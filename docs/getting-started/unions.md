# Unions and type aliases

## Type aliases

`@type` creates a transparent alias, not a distinct nominal type:

```el
@type UserId = u64
@type ParseResult = {:ok, i64} | {:error, string}
@type Result[A, E] = {:ok, A} | {:error, E}
@type Maybe[A] = {:just, A} | :nothing
```

Transparent aliases must be **acyclic**, including cycles beneath a managed
container. Recursive data uses a nominal struct instead, so alias expansion and
union normalization always terminate.

`Option[A] = {:some, A} | :none` is supplied by the reserved core prelude and is
not redeclared by user modules.

## Structural unions

`A | B` is a closed structural union. Alternatives are **disjoint** when no
finite substitution of their type variables can make their normalized types
equal. Concrete invariant applications with different arguments are therefore
valid:

```el
@type NumberList = List[i64] | List[f64]
@type TaggedValue = {:ok, i64} | {:ok, string}
```

Physical representation does not determine disjointness; injection records a
hidden member discriminant. A value is injected into a union only when an
expected union type is available:

```el
fn choose(flag: bool) -> i64 | string do
	if flag do
		1
	else
		"one"
	end
end

value: i64 | string = choose(condition)
```

## Matching unions

Use a **typed binding pattern** to select a member of a general union:

```el
fn describe(value: i64 | string) -> string do
	match value do
		number: i64 -> Show.show(number)
		text: string -> text
	end
end
```

Tagged alternatives use structural patterns such as `{:ok, value}`.

::: note
A union cannot be an `impl` target in v1. The one protocol it implements is
`Show`, when every member does, so a union value prints as its current member:

```el
parsed: {:ok, i64} | {:error, string} = {:error, "bad digit"}
IO.println("parsed: #{parsed}")   # parsed: {:error, "bad digit"}

label: string | :none = "none"
IO.println(label)                 # "none"
```

A `string` member is quoted, so `"none"` stays distinct from `:none`. A union
with a member that lacks `Show`, such as `f64 | :none`, is rejected (`E2120`).
For any other protocol, match the union before calling member-specific
behavior.
:::

## Overlap errors

Overlapping alternatives are rejected at compile time with a witness. These
aliases are all invalid because their generic alternatives can overlap after
substitution:

```el
@type Either[A, B] = A | B
@type Optional[A] = A | :none
@type SpecialBox[A] = Box[A] | Box[i64]
```

For `SpecialBox`, the diagnostic identifies `A = i64` as the witness that makes
both members equal. Recursive aliases are also rejected:

```el
@type Loop = Loop
@type RecursiveList = [RecursiveList]
```

Express managed recursion through a nominal struct field instead.

## Reason atoms in tuple slots

A tuple slot can contain a closed union of atoms. Construction and patterns
can name one atom from that union:

```el
@type LoadResult = {:ok, string} | {:error, :not_found | :invalid_utf8 | :other, string}

# Returns text from path, or the read failure and a message.
fn load(path: string) -> LoadResult do
	with {:ok, text} <- File.read_text(path) do
		{:ok, text}
	else
		{:error, :not_found, message} -> {:error, :not_found, message}
		{:error, :invalid_utf8, message} -> {:error, :invalid_utf8, message}
		{:error, _, message} -> {:error, :other, message}
	end
end
```

The checker counts the atoms covered by each pattern. Missing reasons receive
`E2126`; an arm already covered by an earlier arm receives `E2125`. A catch-all
reason binding keeps the slot's declared union type.

A narrower structural union widens into an expected union containing all its
members. Tuples widen element by element, including their reason slots. This
allows a helper to propagate an error into a larger reason set through a
return, argument, or `with`. Every source member must have exactly one target.
