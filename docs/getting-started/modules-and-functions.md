# Modules and functions

## Declarations

Named functions use `fn`. Parameter types are explicit, and a block returns its
final expression:

```el
fn add(left: i64, right: i64) -> i64 do
	left + right
end

private fn greet(name: string) do
	IO.println("Hello, #{name}")
end
```

Functions are public by default. `private fn` restricts access to the declaring
module. An omitted return annotation means `unit`. A module cannot declare
the same function name at multiple arities.

## Names and unused bindings

Value and function names use ASCII `snake_case`. One leading `_` is legal,
such as `_context` or `_helper`. Names such as `__value`, `_1`, and `_Value`
are invalid. A lone `_` is a wildcard pattern, not a binding name.

Prefix a binding or parameter with `_` when you intentionally do not read it:

```el
callback = fn _item: i64, count: i64 -> count + 1 end
IO.println(Enum.reduce([10, 20, 30], 0, callback)) # 3
```

Unused bindings and private functions produce warnings after a successful
check. A leading `_` exempts them. See [Warnings and diagnostics](/getting-started/cli#warnings-and-diagnostics).

## Explicit generics

Declare PascalCase type parameters in square brackets after the function name.
Put protocol bounds on each parameter:

```el
fn maximum[T: Ord](left: T, right: T) -> T do
	if left >= right do left else right end
end

fn describe[T: Show](value: T) -> string do
	"value = #{value}"
end
```

Type applications also use square brackets, such as `Box[i64]` and
`Map[string, i64]`. Use `T: Eq + Hash` to require multiple protocols. Type
variables are never introduced implicitly. Call sites infer type arguments
from values and the expected result; `maximum[i64](1, 2)` is unsupported.

Inside the function, a type parameter stands for a type that the caller chose. A
value of another type does not fit it, even one that some callers would pass:

```el
# Rejected: 0 is an i64, and T can be any type.
fn first_or_zero[T](values: [T]) -> T do
	match values do
		[value | _] -> value
		[] -> 0
	end
end
```

## Function values and closures

Named functions and anonymous functions share the same function types:

```el
fn square(value: i64) -> i64 do
	value * value
end

fn apply(value: i64, callback: (i64) -> i64) -> i64 do
	callback(value)
end

fn demo() do
	IO.println(apply(5, square))
	double = fn value: i64 -> value * 2 end
	IO.println(apply(5, double))
end
```

Anonymous functions use `fn parameters -> body end`, without `do`. Parameter
types may come from an expected callback type or constraints in the body:

```el
minimum: i64 = 10
keep = fn value -> value > minimum end
selected = Enum.filter([5, 15, 20], keep) # [15, 20]
```

`fn value -> value end` needs an annotation or expected function type because
its body does not determine the parameter type. Later calls do not infer the
type of an earlier closure binding.

Closures capture referenced outer values when the closure is created. Captures
are immutable snapshots, including captures of mutable locals:

```el
mut offset: i64 = 1
add_offset = fn value: i64 -> value + offset end
offset := 10
IO.println(add_offset(5)) # 6
```

Closures can escape their defining function. Capturing a resource handle keeps
its existing aliasing behavior. Function values have no `Eq`, `Ord`, `Hash`,
or `Show` implementation.

### Patterns and clauses

Anonymous-function parameters may destructure values. Multiple clauses use
patterns and must cover every possible argument:

```el
sum_pair = fn {left, right}: {i64, i64} -> left + right end

label: (Option[i64]) -> string = fn
	{:some, value} -> "value = #{value}"
	:none -> "missing"
end
```

Guards and named multi-clause functions remain unsupported.

### Capture shorthand

`&(expression)` creates an anonymous function. `&1`, `&2`, and later numbered
arguments supply its parameters:

```el
squares: [i64] = Enum.map([1, 2, 3], &(&1 * &1))
total = Enum.reduce([1, 2, 3], 0, &(&1 + &2))
```

Placeholders start at `&1` and must be contiguous. Partial application syntax
and bound receiver methods are not supported.

A protocol method is a function value too, when the expected type tells the
compiler which implementation to use:

```el
labels = Enum.map([1, 2, 3], Show.show) # ["1", "2", "3"]
```

Library functions with a protocol bound, such as `IO.println`, need a closure:
`Enum.each(names, fn name -> IO.println(name) end)`.

## Newlines and pipelines

EL has no semicolons. A newline separates complete constructs. A line continues
inside open delimiters, after a comma, after an operator awaiting its right
operand, or before a leading pipeline operator.

```el
result = "ONE TWO"
	|> String.downcase
	|> String.split(" ")
	|> Enum.frequencies
	|> IO.inspect
```

`|>` inserts its left value as the first argument of its right-hand call.
`value |> transform(a, b)` means `transform(value, a, b)`. A bare target such
as `value |> transform` means `transform(value)`. Pipelines associate left to
right and require statically resolvable targets.

In multiline pipelines, `|>` begins each continued line after indentation,
and its right operand starts on that line. Other operators cannot continue a
complete expression from the preceding line.

## One module per file

Each source file starts with one `module` header. The file provides the module
boundary, so the header takes neither `do` nor `end`:

```el
module Geometry

fn square(value: i64) -> i64 do
	value * value
end
```

| Source path | Header | With namespace `Example` |
| --- | --- | --- |
| `src/main.ell` | `module Main` | `Example.Main` |
| `src/web/client.ell` | `module Web.Client` | `Example.Web.Client` |
| `src/json_api.ell` | `module JsonApi` | `Example.JsonApi` |
| `src/foo/index.ell` | `module Foo.Index` | `Example.Foo.Index` |

Path components use lowercase `snake_case` and convert to `PascalCase`.
Acronyms and `index.ell` receive no special treatment.

## Name resolution and visibility

EL has no imports. A file can shorten qualified module paths with `@alias`
(see below). Current-module functions use bare names;
other modules use qualified names:

```el
validate(value)              # current module
Web.Client.get(url)          # current package
Parser.Decoder.decode(input) # dependency whose namespace is Parser
IO.println(message)          # core prelude
```

Bare names resolve through lexical scope, the current module, and the fixed
prelude. A local binding shadows a bare function name. Qualified public names
remain available. Every package in a resolved graph has a distinct root namespace.

The names of the [standard library modules](/std/), such as `JSON`, `Record`, and
`Task`, are reserved against package declarations and dependency root namespaces,
except for the protocols `Reader`, `Writer`, and `Show`. The prelude provides
qualified functions, with no bare function imports.

Structs, aliases, protocols, implementations, and ordinary struct fields are
public. Opaque resource structs hide their fields and construction.

### Module aliases

`@alias` shortens a module path for the rest of one file. Aliases come directly
after the `module` header, one per line, before every other declaration:

```el
module Main

@alias Shapes.Area
@alias Txt = String

fn main() -> i32 do
	rect = %Area.Rect{width: 3, height: 4}
	IO.println("area #{Area.of(rect)}")
	IO.println(Txt.downcase("DONE"))
	0
end
```

`@alias Shapes.Area` binds the last segment, `Area`; `@alias Txt = String`
binds `Txt`. An alias applies only to its file and is not exported. Only the
first segment of a qualified path is replaced, so a bare `Area` or `Rect` is
not an alias, and an alias never brings an unqualified name into scope. The
target must name a package module, a dependency module, or a prelude module;
otherwise the resolver reports `E2025`.

An alias name that matches a module root, a dependency namespace, or a prelude
protocol such as `Show` is an error (`E2189`), as is one that matches a type,
protocol, or alias declared in the file (`E2190`). An alias that nothing uses
gets `W0004`. An `@alias` after another declaration is a syntax error. The
language server resolves aliases in hover and completion.

## Comments

`#` starts a line comment except when it begins `#[` or `#|`. Block comments
use `#| ... |#` and may nest:

```el
# A line comment.
#| An outer comment.
	#| A nested comment. |#
|#
```
