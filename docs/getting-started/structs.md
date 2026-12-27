# Structs

## Declaration and construction

`struct` declares a nominal type with immutable fields. Every field must be
initialized:

```el
@derive [Eq, Show, Hash]
struct User do
	id: u64
	name: string
end

user = %User{id: 1, name: "Ada"}
```

A field name alone stands for `name: name` in a struct literal, a struct
update, and a struct pattern. Punned and explicit fields mix in any order:

```el
id: u64 = 1
name = "Ada"
user = %User{id, name}
renamed = %{user | name: "Grace"}
older = %{user | id: 2, name}

match user do
	%User{id, name: "Ada"} -> id
	_ -> 0
end
```

In a literal or update the name must be a visible local. In a pattern it binds
a new local. A map entry always needs `=>`, so `%{key}` is a syntax error.

## Value semantics

Structs have value semantics and no observable identity. Immutable fields may
share storage. With the managed runtime, a struct with nine or more fields is
an immutable heap record, and copying it copies a reference. Smaller structs
are copied as aggregates. Equality, ordering, and hashing compare fields.

The representation does not change update behavior or the rules for recursive
types. See [Recursive data](#recursive-data).

An immutable struct update, `%{value | field: replacement}`, returns a new
struct with the named field replaced and leaves `value` unchanged. Multiple
fields may be replaced in one expression:

```el
original = %User{id: 1, name: "Ada"}
renamed = %{original | name: "Grace"}

# original.name is still "Ada"
# renamed.name is "Grace"

older = %{original | id: 2, name: "Grace"}
```

Fields are not independently mutable, but a direct field update may reconstruct
a struct and rebind a mutable local:

```el
mut renamed = original
renamed.name := "Grace"
```

The root must be a mutable local, the assigned value must have exactly the
field's type, and the update evaluates to `unit`. Nested field paths rebuild
each enclosing struct and rebind the mutable root. Parameters, temporaries,
and call results are not update targets:

```el
# Rejected: updating a field through an immutable root
point = %Point{x: 1, y: 2}
point.x := 2

mut user = initial_user
user.address.city := "Paris"

# Fixed arrays also support indexed updates through a mutable local.
mut items = #[1, 2, 3]
items[0] := 9
```

## Generic structs

```el
struct Box[A] do
	value: A
end

struct Pair[A, B] do
	first: A
	second: B
end
```

Type application uses square brackets:

```el
boxed: Box[i64] = %Box{value: 42}
pair: Pair[string, i64] = %Pair{first: "age", second: 37}
```

## Recursive data

Recursive nominal data must cross **managed indirection**. A list-backed tree
node is valid:

```el
struct Node do
	value: i64
	children: [Node]
end
```

A recursive struct like this one can derive `Eq`, `Ord`, `Show`, and `Hash`.

A direct field, tuple, fixed array, structural union, or user-defined value
struct does not break a recursive layout cycle:

```el
# Rejected: direct recursion without managed indirection
struct InvalidNode do
	next: InvalidNode
end
```

## Deriving

`@derive` placed immediately before a `struct` declaration asks the compiler
to generate protocol implementations (compiler-generated `impl` blocks), so
no manual `impl` is needed. Each protocol is implemented field by field:

- `Eq` — structural equality backing `==` and `!=`: two structs are equal when
  every field is equal.
- `Ord` — a total order backing `<`, `<=`, `>`, and `>=`: fields compare
  lexicographically in declaration order, with a proper prefix sorting first.
- `Show` — a readable conversion to `string`, used by `IO.print`, `IO.println`,
  and `IO.report`. The text has the form `%User{id: 1, name: "Ada"}`. It is for
  people, not a stable serialization format.
- `Hash` — feeds every field, in declaration order, into the seeded hasher used
  by maps. It is consistent with derived `Eq`: values equal under `==` produce
  equivalent hash data.
- `Record` — conversion to and from rows and JSON. See [Record](/std/record) for
  the field types it supports.

```el
@derive [Eq, Show, Hash]
struct User do
	id: u64
	name: string
end

first = %User{id: 1, name: "Ada"}
second = %User{id: 1, name: "Ada"}
other = %User{id: 2, name: "Grace"}

first == second     # true
first != other      # true
IO.println(other)   # prints %User{id: 2, name: "Grace"}
```

Ordering is decided by the earliest differing field:

```el
@derive [Ord]
struct Point do
	x: i64
	y: i64
end

%Point{x: 1, y: 2} < %Point{x: 1, y: 3}   # true; y breaks the tie
%Point{x: 1, y: 3} < %Point{x: 2, y: 0}   # true; x decides
```

A derived implementation exists only when every field implements the protocol.
`Eq` for `User` above needs `Eq` for both `u64` and `string`. The declaration
itself is accepted either way; using an implementation that does not exist is the
error: `E2120`, `E2139` for a comparison, or `E2123` for a map key.

`f32` and `f64` implement none of `Eq`, `Ord`, and `Hash`, because IEEE NaN
violates the protocol laws. They also lack `Show`; use `Format.float` for text:

```el
# Compiles, but Measurement has no Show: f64 has none.
@derive [Show]
struct Measurement do
	value: f64
end

# Compiles, but BadMeasurement has neither Eq nor Hash.
@derive [Eq, Hash]
struct BadMeasurement do
	value: f64
end
```

`Map[K, V]` implements `Eq` and `Show` but neither `Ord` nor `Hash`, so a struct
with a map field has only the first two. A union, `Option` included, implements
only `Show`, so a struct with an `Option` field has no `Eq`, `Ord`, or `Hash`. You
can also request a subset of the protocols, such as `@derive [Show]`.

For generic structs, the generated implementation constrains
the struct's type parameters, so it exists exactly where the field constraints
hold:

```el
@derive [Eq, Show]
struct Box[A] do
	value: A
end

# The compiler generates:
#   impl Eq for Box[A: Eq]
#   impl Show for Box[A: Show]

boxed: Box[i64] = %Box{value: 42}   # ok: i64 implements Eq and Show
```

`@derive` and an explicit `impl` for the same protocol and struct conflict
and are a compile-time error:

```el
# Rejected: the derived and explicit Show implementations conflict
@derive [Eq, Show]
struct Point do
	x: i64
	y: i64
end

impl Show for Point do
	fn show(value: Point) -> string do
		"Point(" ++ Show.show(value.x) ++ ", " ++ Show.show(value.y) ++ ")"
	end
end
```
