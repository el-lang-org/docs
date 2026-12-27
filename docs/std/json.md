# JSON

`JSON.Value` is one JSON value: a parsed document, or one that you build here. It
is immutable and opaque, and implements none of `Eq`, `Ord`, `Hash`, or `Show`.
Use `JSON.view` to look inside it.

```el
document = JSON.object([
	{"id", JSON.int(1)},
	{"tags", JSON.array([JSON.string("el"), JSON.string("docs")])}
])
IO.println(JSON.encode(document))
# {"id":1,"tags":["el","docs"]}

match JSON.view(document) do
	{:object, members} -> IO.println(Enum.count(members))
	_ -> IO.println("not an object")
end
# 2
```

To convert whole structs, derive a codec with [Record](/std/record).

## Read and write text

### JSON.decode

```el
JSON.decode(text: string) -> {:ok, JSON.Value} | {:error, string}
```

Parses all of `text` as one JSON document. Returns `{:ok, value}`, or
`{:error, message}` with the line and column of the mistake. The message is for a
person; its wording can change.

```el
match JSON.decode("{\"answer\":42}") do
	{:ok, value} -> IO.println(JSON.encode(value))
	{:error, message} -> IO.report(message)
end
# Prints {"answer":42}
```

### JSON.encode

```el
JSON.encode(value: JSON.Value) -> string
```

Returns `value` as compact JSON text. Object members keep their order, decoded
numbers keep their spelling, and strings are escaped.

```el
text = JSON.encode(JSON.array([JSON.int(1), JSON.null()])) # "[1,null]"
```

### JSON.format

```el
JSON.format(value: JSON.Value) -> string
```

Returns `value` as JSON text over several lines, indented by two spaces. It keeps
the same order and number spellings as `encode`.

```el
IO.println(JSON.format(JSON.object([{"answer", JSON.int(42)}])))
# {
#   "answer": 42
# }
```

## Look inside a value

```el
@type JSON.View =
	:null | {:bool, bool} | {:int, i64} | {:uint, u64} | {:float, f64} |
	{:string, string} | {:array, [JSON.Value]} | {:object, [{string, JSON.Value}]}
```

### JSON.view

```el
JSON.view(value: JSON.Value) -> JSON.View
```

Returns the shape of `value`, one level deep: the items of an array and the
members of an object stay `JSON.Value`, so call `view` on them in turn. Object
members keep their document order, repeated keys included.

```el
fn field(value: JSON.Value, name: string) -> Option[JSON.Value] do
	match JSON.view(value) do
		{:object, members} ->
			for {key, member} in members do
				if key == name do return {:some, member} end
			end
			:none
		_ -> :none
	end
end
```

A number without a fraction or exponent is `{:int, n}` when it fits `i64` and
`{:uint, n}` when it fits only `u64`. Any other number is `{:float, x}` with the
nearest `f64`, which is infinite past the `f64` range.

### JSON.number_text

```el
JSON.number_text(value: JSON.Value) -> Option[string]
```

Returns the exact text of a JSON number, or `:none` when `value` is not a number.
Use it for integers beyond `u64` or decimals that `f64` cannot hold.

```el
text = JSON.number_text(JSON.int(-5)) # {:some, "-5"}
```

## Build a value

### JSON.null

```el
JSON.null() -> JSON.Value
```

Returns JSON `null`.

```el
text = JSON.encode(JSON.null()) # "null"
```

### JSON.bool

```el
JSON.bool(flag: bool) -> JSON.Value
```

Returns JSON `true` or `false`.

```el
text = JSON.encode(JSON.bool(true)) # "true"
```

### JSON.int

```el
JSON.int(number: i64) -> JSON.Value
```

Returns a signed integer as a JSON number.

```el
text = JSON.encode(JSON.int(-12)) # "-12"
```

### JSON.uint

```el
JSON.uint(number: u64) -> JSON.Value
```

Returns an unsigned integer as a JSON number.

```el
text = JSON.encode(JSON.uint(18446744073709551615)) # "18446744073709551615"
```

### JSON.float

```el
JSON.float(number: f64) -> JSON.Value
```

Returns `number` as the shortest JSON number that reads back as the same `f64`,
with `.0` added when it would otherwise look like an integer. Exponent notation is
used below 1e-6 and from 1e21. NaN and the infinities have no JSON form and give
`null`.

```el
tenth = JSON.encode(JSON.float(0.1))     # "0.1"
hundred = JSON.encode(JSON.float(100.0)) # "100.0"
```

### JSON.string

```el
JSON.string(text: string) -> JSON.Value
```

Returns `text` as a JSON string. `encode` and `format` escape it.

```el
text = JSON.encode(JSON.string("line\n")) # "\"line\\n\""
```

### JSON.array

```el
JSON.array(items: [JSON.Value]) -> JSON.Value
```

Returns a JSON array of `items`, in order.

```el
text = JSON.encode(JSON.array(Enum.map([1, 2, 3], JSON.int))) # "[1,2,3]"
```

### JSON.object

```el
JSON.object(members: [{string, JSON.Value}]) -> JSON.Value
```

Returns a JSON object with `members` in order. A repeated key appears twice, as a
decoded document keeps it.

```el
text = JSON.encode(JSON.object([{"id", JSON.int(1)}])) # "{\"id\":1}"
```
