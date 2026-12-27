# Pattern matching

## Immutable bindings

`=` introduces an immutable binding. A type annotation is optional when the type
can be inferred:

```el
answer = 42
next: i64 = answer + 1
message: string = "ready"
```

`=` is binding, **not** assignment. Bindings are immutable by default.

## Mutable locals

Use `mut` when a local binding must change, and `:=` to update it. `:=`
evaluates to `unit`:

```el
mut count: i64 = 0
count := count + 1
```

A mutable local can be rebound only with the same type.

## Common mistakes

```el
# Rejected: updating an immutable binding
x = 1
x := 2

# Rejected: rebinding with a different type
mut count: i64 = 1
count := "one"
```

## Errors are values

EL v1 has no exceptions. Recoverable errors are ordinary tagged values that you
match exhaustively:

```el
# Prints input as a decimal i64, or reports its conversion error to stderr.
fn print_number(input: string) do
	match String.to_integer(input) do
		{:ok, value} -> IO.println(value)
		{:error, _, message} -> IO.report(message)
	end
end
```

## Match expressions

`match` is an expression. Its arms must be exhaustive, and when its result is
used, every reachable arm must produce the same type (subject to expected-union
injection):

```el
fn unwrap_or(result: {:ok, i64} | {:error, string}, fallback: i64) -> i64 do
	match result do
		{:ok, value} -> value
		{:error, reason} -> fallback
	end
end
```

A wildcard covers all remaining alternatives:

```el
name = match status do
	:ready -> "ready"
	_ -> "not ready"
end
```

## Patterns

V1 patterns include:

- wildcards: `_`
- new immutable bindings: `value`
- literals: `200`, `:ready`, `"text"`
- literal string prefixes: `"prefix" ++ rest` or `"prefix" ++ _`
- tuples and tagged tuples: `{:ok, value}`
- empty and head/tail list patterns: `[]`, `[value | rest]`
- partial struct patterns
- byte-aligned bitstring patterns
- typed structural-union member bindings: `number: i64`

Pattern bindings are local to their arm, and one pattern cannot bind the same
name twice.

Tuple patterns nest, also through a component that is itself a union:

```el
@type Key = {:char, string} | :up | :down
@type Event = {:key, Key} | :tick

fn describe(event: Event) -> string do
	match event do
		{:key, {:char, "q"}} -> "quit"
		{:key, {:char, text}} -> "typed #{text}"
		{:key, _} -> "arrow"
		:tick -> "tick"
	end
end
```

## String-prefix patterns

A literal prefix can match a string and bind its entire remainder, including
an empty remainder:

```el
# Returns the text after "say ", "stopping" for "quit", or "unknown command".
fn command_body(input: string) -> string do
	match input do
		"say " ++ text -> text
		"quit" -> "stopping"
		_ -> "unknown command"
	end
end

command_body("say hello") # "hello"
command_body("say ")      # ""
```

Matching compares exact UTF-8 bytes, case-sensitively and without Unicode
normalization. The captured remainder is a valid `string`.
Use `"prefix" ++ _` when you only need to test a prefix. A successful wildcard
match skips remainder validation, allocation, and copying.

Prefix patterns work inside tuples and structs, `with` clauses, and
multi-clause anonymous functions. The left side must be a string literal
without interpolation; the right side must be a new binding or `_`.
Dynamic prefixes, suffix captures, and chained concatenation patterns are invalid.

Arms still match from top to bottom. A prefix covers every later literal or
prefix that starts with it. For example, an arm for `"a" ++ _` makes a later
`"ab"` arm unreachable. An empty prefix matches every string. Nonempty prefixes
need a catch-all for exhaustiveness.

## Exhaustiveness

Every match must be exhaustive — including a match over an infinite type, which
normally ends with a wildcard or binding catch-all:

```el
label = match status_code do
	200 -> "ok"
	404 -> "not found"
	_ -> "other"
end
```

Arms are tried from top to bottom. An arm after a wildcard or general binding is
unreachable and rejected.

::: warning Not in v1
Match guards, alternative patterns (`p1 | p2`), pinning, and map patterns are
not part of v1.
:::

## With expressions

`with` chains refutable operations and returns the first failure unchanged,
avoiding nested `match` expressions for tagged-result pipelines:

```el
with {:ok, left} <- parse_left(input),
		 {:ok, right} <- parse_right(input) do
	{:ok, left + right}
end
```

Each clause is `pattern <- expression`. Clauses are evaluated once from left to
right. A matching clause makes its bindings available to later clauses and the
body; the body runs only when every clause matches. The first value that does
not match its clause pattern becomes the result without evaluating the remaining
clauses or the body. An irrefutable clause is valid and has no propagated
failure case.

Every possible propagated failure value must fit the `with` result type, either
exactly or through expected-union injection; without an expected type, the body
establishes the result type:

```el
fn validate(registration: Registration) -> ValidationResult do
	with :ok <- validate_username(registration.username),
			 :ok <- validate_email(registration.email),
			 :ok <- validate_age(registration.age) do
		{:ok, make_user(registration)}
	end
end
```

### Transform failures with else

An optional `else` matches the first unmatched clause value. Its arms must
cover every possible failure from every clause. Clause bindings are unavailable
inside these arms.

```el
# Formats text as JSON, or returns a message when the document is invalid.
fn pretty_or_error(text: string) -> string do
	with {:ok, value} <- JSON.decode(text) do
		JSON.format(value)
	else
		{:error, message} -> "invalid JSON: #{message}"
	end
end
```

An `else` arm that no clause can reach is rejected, as is `else` on a `with`
whose clauses cannot fail.

## Pattern bindings with else

A tuple, list, struct, bitstring, string-prefix, or literal pattern can stand
on the left of `=`. Its names are immutable bindings for the rest of the
enclosing block. An `else` clause handles the values that do not match, so the
success path stays at one level instead of nesting a `match` per step:

```el
# Adds two decimal strings, or returns the message for the first bad one.
fn add(left: string, right: string) -> {:ok, i64} | {:error, string} do
	{:ok, a} = String.to_integer(left, 10) else
		{:error, _, message} -> return {:error, "left: #{message}"}
	end
	{:ok, b} = String.to_integer(right, 10) else
		{:error, _, message} -> return {:error, "right: #{message}"}
	end
	{:ok, a + b}
end
```

The value is evaluated once. Each `else` arm must end in `return`, `break`, or
`continue`; an arm that falls through is a syntax error. Without `else`, the
pattern must cover every value, as in `{host, port} = address`; a refutable
pattern without `else` is a non-exhaustive match (`E2126`). A bare name never
takes `else`, and a pattern binding is never `mut`. `else` follows the value on
the same line, and the first arm is a `pattern ->` header. A typed pattern such
as `n: {:ok, i64} = value` is a pattern binding only with `else`.

## Propagate failures with `?`

Postfix `?` unwraps one operation and returns any other result from the
enclosing function. It has no space before it:

```el
# Adds two decimal strings, or returns the first parse failure unchanged.
fn add(left: string, right: string) -> {:ok, i64} | {:error, string} do
	a = parse(left)?
	b = parse(right)?
	{:ok, a + b}
end
```

The operand must be a union with exactly one success member: `{:ok, T}`,
`{:some, T}`, or `:ok`. On that member `e?` is the payload `T`, or `unit` for
`:ok`. Every other member is returned from the innermost function or
anonymous function, after deferred cleanup runs. Each such member must fit the
function's result type, exactly or by widening, or `el check` reports it at the
`?`:

```text
error[E2186]: `?` can return `{:error, string}`, which does not fit result type `:none | {:ok, i64}`
```

An operand with no success member or more than one is `E2185`, and one that
cannot fail is `E2187`. In a pipeline, `x |> f()?` means `(x |> f())?`. A
deferred block cannot use `?` (`E2142`).

An anonymous function takes its result type from the expected function type.
When none fixes it, the checker infers one from the body plus each failure, so
a `map` callback needs no annotation:

```el
results = Enum.map(["1", "x"], fn text -> {:ok, parse(text)? * 2} end)
```

If the body does not check without a result type, `E2188` asks for an
annotation. `?` is shorthand for a `with` that returns each failure; a
`with :ok <- ...` chain stays valid.

## The `Option` type

Positional lookup and similar operations return the reserved core prelude type
`Option[a] = {:some, a} | :none`:

```el
match Map.fetch(scores, "Ada") do
	{:some, score} -> IO.println(score)
	:none -> IO.println("missing")
end
```
