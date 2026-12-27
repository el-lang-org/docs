# Record

`Record` turns structs into data and back. `@derive [Record]` on a struct
generates a codec that lists the struct's fields and converts its values to and
from a generic row. JSON conversion is built on it, and so can be your own code
for storage or forms.

```el
@derive [Record]
struct Author do
	name: string
	email: Option[string]
end

@derive [Record]
struct Post do
	id: u64
	title: string
	status: :draft | :published
	tags: [string]
	author: Author
end

author = %Author{name: "Ada", email: :none}
post = %Post{id: 1, title: "Hi", status: :draft, tags: ["el"], author}
codec: Record.Codec[Post] = Record.codec()

IO.println(JSON.encode(Record.dump_json(post, codec)))
# {"id":1,"title":"Hi","status":"draft","tags":["el"],"author":{"name":"Ada","email":null}}

match JSON.decode("{\"id\":2,\"title\":\"New\",\"status\":\"gone\",\"tags\":[],\"author\":{\"name\":\"Bo\"}}") do
	{:ok, document} ->
		match Record.load_json(document, codec) do
			{:ok, loaded} -> IO.println(loaded.title)
			{:error, _, message} -> IO.println(message)
		end
	{:error, message} -> IO.report(message)
end
# status: expected one of :draft, :published, found :gone
```

`Record.codec()` is a method of the `Record` protocol. It has no arguments, so
the expected type chooses the struct: annotate the binding with
`Record.Codec[Post]`.

## Fields that can be derived

| Field type | Kind | Row value |
| --- | --- | --- |
| `bool` | `:bool` | `{:bool, value}` |
| `i8`, `i16`, `i32`, `i64`, `isize` | `{:int, width}` | `{:int, value}` |
| `u8`, `u16`, `u32`, `u64`, `usize` | `{:uint, width}` | `{:uint, value}` |
| `f32`, `f64` | `{:float, width}` | `{:float, value}` |
| `string` | `:string` | `{:string, value}` |
| `bytes` | `:bytes` | `{:bytes, value}` |
| A union of bare atoms | `{:atoms, names}` | `{:atom, name}` |
| `Option[T]` | `{:option, elem}` | `:null` or the value of `T` |
| `[T]` | `{:list, elem}` | `{:list, items}` |
| `Map[string, T]` | `{:map, elem}` | `{:row, row}` in insertion order |
| A struct that implements `Record` | `{:record, name, fields}` | `{:row, row}` |

Any other field type is rejected with `E2194`, and so is a struct that contains
itself through derived `Record` fields. A type parameter that a field uses gets
the bound `Record` on the generated implementation. Deriving `Record` beside an
explicit `impl Record` for the same struct is `E2033`.

## Loading rules

Loading checks the fields in declaration order and returns the first problem as
`{:error, :invalid, message}`. The message starts with the path to the value, such
as `author.name: missing required field` or `tags[1]: expected a string, found an
integer`.

- Unknown keys are ignored.
- A missing key or a null loads as `:none` for an `Option` field. For any other
  field it is an error.
- Kinds do not convert: the string `"1"` does not load into an integer field.
- An integer loads into any integer field whose width holds it. It loads into a
  float field only when the float holds it exactly.
- A float loads into an `f32` field by rounding to the nearest value. One past the
  `f32` range becomes infinite, which JSON writes as `null`.
- An atom field accepts only the names in its type.

## Types

```el
@type Record.Value =
	:null | {:bool, bool} | {:int, i64} | {:uint, u64} | {:float, f64} |
	{:string, string} | {:bytes, bytes} | {:atom, string} |
	{:list, Record.Items} | {:row, Record.Row}
@type Record.IntWidth = :i8 | :i16 | :i32 | :i64 | :isize
@type Record.UintWidth = :u8 | :u16 | :u32 | :u64 | :usize
@type Record.FloatWidth = :f32 | :f64
@type Record.Kind =
	:bool | {:int, Record.IntWidth} | {:uint, Record.UintWidth} |
	{:float, Record.FloatWidth} | :string | :bytes | {:atoms, [string]} |
	{:option, Record.Elem} | {:list, Record.Elem} | {:map, Record.Elem} |
	{:record, string, [Record.Field]}
@type Record.Loaded[T] = {:ok, T} | {:error, :invalid, string}
```

These structs belong to `Record`. `Codec.name` is the struct's declared name, and
`Codec.fields` lists its fields in declaration order. `Elem` holds exactly one
kind: that of a list item, a map value, or an option's payload.

```el
struct Codec[T] do
	name: string
	fields: [Record.Field]
	to_row: (T) -> Record.Row
	from_row: (Record.Row) -> Record.Loaded[T]
end

struct Field do
	name: string
	kind: Record.Kind
end

struct Row do
	entries: [{string, Record.Value}]
end

struct Items do
	values: [Record.Value]
end

struct Elem do
	kinds: [Record.Kind]
end
```

## JSON

### Record.dump_json

```el
Record.dump_json[T](value: T, codec: Record.Codec[T]) -> JSON.Value
```

Converts `value` to a JSON object with `codec`. It never fails; `Record.to_json`
describes how each kind of value is written.

```el
@derive [Record]
struct Point do
	x: i64
	y: i64
end

codec: Record.Codec[Point] = Record.codec()
IO.println(JSON.encode(Record.dump_json(%Point{x: 1, y: 2}, codec))) # {"x":1,"y":2}
```

### Record.load_json

```el
Record.load_json[T](value: JSON.Value, codec: Record.Codec[T]) -> Record.Loaded[T]
```

Loads a `T` from a JSON object with `codec`. A string becomes an atom in an atom
field, and base64 text becomes bytes in a `bytes` field, at any depth. The
[loading rules](#loading-rules) then apply. A document that is not an object
fails with a message such as `expected an object, found an array`. A repeated key or
a number past the `f64` range fails first, wherever it is in the document, also
under a key that the struct does not have.

```el
@derive [Record]
struct Point do
	x: i64
	y: i64
end

codec: Record.Codec[Point] = Record.codec()
document = JSON.object([{"x", JSON.int(1)}, {"y", JSON.string("2")}])
match Record.load_json(document, codec) do
	{:ok, point} -> IO.println(point.x)
	{:error, _, message} -> IO.println(message)
end
# Prints y: expected an integer, found a string.
```

### Record.to_json

```el
Record.to_json(value: Record.Value) -> JSON.Value
```

Converts `value` to JSON. It never fails. Rows become objects in entry order,
lists become arrays, and atoms become their names as strings. `bytes` become
standard base64 text with padding. A NaN or infinite float becomes `null`.

```el
data = Record.dump_bytes(Bytes.from_list([1, 2, 3]))
IO.println(JSON.encode(Record.to_json(data))) # "AQID"
```

### Record.from_json

```el
Record.from_json(value: JSON.Value) -> Record.Loaded[Record.Value]
```

Converts JSON to a value without a codec, so strings stay strings and nothing
becomes an atom or `bytes`. Returns `{:error, :invalid, message}` for an object
with a repeated key or a number past the `f64` range. Use `load_json` to load a
struct.

```el
match Record.from_json(JSON.object([{"id", JSON.int(1)}, {"id", JSON.int(2)}])) do
	{:ok, _} -> IO.println("loaded")
	{:error, _, message} -> IO.println(message)
end
# Prints id: duplicate key.
```

## Rows and fields

### Record.lookup

```el
Record.lookup(row: Record.Row, name: string) -> Option[Record.Value]
```

Returns the value stored under `name` in `row`, or `:none` when the row has no
such key.

```el
row = %Record.Row{entries: [{"id", Record.dump_u64(1)}]}
match Record.lookup(row, "id") do
	{:some, {:uint, id}} -> IO.println(id)
	_ -> IO.println("no id")
end
# Prints 1.
```

### Record.required_field

```el
Record.required_field(row: Record.Row, name: string) -> Record.Loaded[Record.Value]
```

Returns the value of the field `name`, or an error that names the field when
`row` has no such key.

```el
row = %Record.Row{entries: []}
match Record.required_field(row, "id") do
	{:ok, _} -> IO.println("found")
	{:error, _, message} -> IO.println(message)
end
# Prints id: missing required field.
```

### Record.optional_field

```el
Record.optional_field(row: Record.Row, name: string) -> Record.Value
```

Returns the value of the field `name`, or `:null` when `row` has no such key.

```el
row = %Record.Row{entries: []}
match Record.optional_field(row, "email") do
	:null -> IO.println("no email")
	_ -> IO.println("has email")
end
```

### Record.elem

```el
Record.elem(kind: Record.Kind) -> Record.Elem
```

Wraps `kind` as the element kind of a list, a map, or an option. A hand-written
codec uses it to describe such a field.

```el
tags = %Record.Field{name: "tags", kind: {:list, Record.elem(:string)}}
IO.println(tags.name)
```

## Convert to values

A derived codec is made of these functions, and a hand-written one can use them
too. None of them fails.

### Record.dump_bool

```el
Record.dump_bool(value: bool) -> Record.Value
```

Converts a `bool` to a value.

```el
value = Record.dump_bool(true) # {:bool, true}
```

### Record.dump_i8

```el
Record.dump_i8(value: i8) -> Record.Value
```

Converts an `i8` to an `:int` value.

```el
value = Record.dump_i8(-5) # {:int, -5}
```

### Record.dump_i16

```el
Record.dump_i16(value: i16) -> Record.Value
```

Converts an `i16` to an `:int` value.

```el
value = Record.dump_i16(-300) # {:int, -300}
```

### Record.dump_i32

```el
Record.dump_i32(value: i32) -> Record.Value
```

Converts an `i32` to an `:int` value.

```el
value = Record.dump_i32(70000) # {:int, 70000}
```

### Record.dump_i64

```el
Record.dump_i64(value: i64) -> Record.Value
```

Converts an `i64` to an `:int` value.

```el
value = Record.dump_i64(42) # {:int, 42}
```

### Record.dump_isize

```el
Record.dump_isize(value: isize) -> Record.Value
```

Converts an `isize` to an `:int` value.

```el
value = Record.dump_isize(-1) # {:int, -1}
```

### Record.dump_u8

```el
Record.dump_u8(value: u8) -> Record.Value
```

Converts a `u8` to a `:uint` value.

```el
value = Record.dump_u8(255) # {:uint, 255}
```

### Record.dump_u16

```el
Record.dump_u16(value: u16) -> Record.Value
```

Converts a `u16` to a `:uint` value.

```el
value = Record.dump_u16(8080) # {:uint, 8080}
```

### Record.dump_u32

```el
Record.dump_u32(value: u32) -> Record.Value
```

Converts a `u32` to a `:uint` value.

```el
value = Record.dump_u32(70000) # {:uint, 70000}
```

### Record.dump_u64

```el
Record.dump_u64(value: u64) -> Record.Value
```

Converts a `u64` to a `:uint` value.

```el
value = Record.dump_u64(42) # {:uint, 42}
```

### Record.dump_usize

```el
Record.dump_usize(value: usize) -> Record.Value
```

Converts a `usize` to a `:uint` value.

```el
value = Record.dump_usize(3) # {:uint, 3}
```

### Record.dump_f32

```el
Record.dump_f32(value: f32) -> Record.Value
```

Converts an `f32` to a `:float` value. The conversion to `f64` is exact.

```el
value = Record.dump_f32(0.5) # {:float, 0.5}
```

### Record.dump_f64

```el
Record.dump_f64(value: f64) -> Record.Value
```

Converts an `f64` to a `:float` value.

```el
value = Record.dump_f64(0.1) # {:float, 0.1}
```

### Record.dump_string

```el
Record.dump_string(value: string) -> Record.Value
```

Converts a `string` to a value.

```el
value = Record.dump_string("Ada") # {:string, "Ada"}
```

### Record.dump_bytes

```el
Record.dump_bytes(value: bytes) -> Record.Value
```

Converts `bytes` to a value.

```el
value = Record.dump_bytes(String.bytes("Ada"))
```

### Record.dump_option

```el
Record.dump_option[T](value: Option[T], dump: (T) -> Record.Value) -> Record.Value
```

Converts an option: `:null` for `:none`, otherwise `dump` of the payload.

```el
age: Option[i64] = {:some, 3}
value = Record.dump_option(age, Record.dump_i64) # {:int, 3}
```

### Record.dump_list

```el
Record.dump_list[T](values: [T], dump: (T) -> Record.Value) -> Record.Value
```

Converts a list, converting each item with `dump`.

```el
value = Record.dump_list(["a", "b"], Record.dump_string)
```

### Record.dump_map

```el
Record.dump_map[T](values: Map[string, T], dump: (T) -> Record.Value) -> Record.Value
```

Converts a map with string keys to a row, in insertion order, converting each
value with `dump`.

```el
value = Record.dump_map(%{"math" => 90}, Record.dump_i64)
IO.println(JSON.encode(Record.to_json(value))) # {"math":90}
```

### Record.dump_record

```el
Record.dump_record[T](value: T, codec: Record.Codec[T]) -> Record.Value
```

Converts a value of a `Record` type to a row with `codec`.

```el
@derive [Record]
struct Point do
	x: i64
	y: i64
end

codec: Record.Codec[Point] = Record.codec()
value = Record.dump_record(%Point{x: 1, y: 2}, codec)
IO.println(JSON.encode(Record.to_json(value))) # {"x":1,"y":2}
```

## Load from values

Each function returns `{:ok, loaded}` or `{:error, :invalid, message}`. `path` names
the value in the message.

### Record.load_bool

```el
Record.load_bool(value: Record.Value, path: string) -> Record.Loaded[bool]
```

Loads a `bool` from a `:bool` value.

```el
match Record.load_bool({:string, "yes"}, "active") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints active: expected a boolean, found a string.
```

### Record.load_i8

```el
Record.load_i8(value: Record.Value, path: string) -> Record.Loaded[i8]
```

Loads an `i8` from an `:int` or `:uint` value that fits in `i8`.

```el
match Record.load_i8({:int, 200}, "size") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints size: 200 does not fit in i8.
```

### Record.load_i16

```el
Record.load_i16(value: Record.Value, path: string) -> Record.Loaded[i16]
```

Loads an `i16` from an `:int` or `:uint` value that fits in `i16`.

```el
match Record.load_i16({:int, 40000}, "size") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints size: 40000 does not fit in i16.
```

### Record.load_i32

```el
Record.load_i32(value: Record.Value, path: string) -> Record.Loaded[i32]
```

Loads an `i32` from an `:int` or `:uint` value that fits in `i32`.

```el
match Record.load_i32({:int, 3000000000}, "size") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints size: 3000000000 does not fit in i32.
```

### Record.load_i64

```el
Record.load_i64(value: Record.Value, path: string) -> Record.Loaded[i64]
```

Loads an `i64` from an `:int` or `:uint` value that fits in `i64`.

```el
match Record.load_i64({:uint, 7}, "size") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints 7.
```

### Record.load_isize

```el
Record.load_isize(value: Record.Value, path: string) -> Record.Loaded[isize]
```

Loads an `isize` from an `:int` or `:uint` value that fits in `isize`.

```el
match Record.load_isize({:uint, 7}, "size") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints 7.
```

### Record.load_u8

```el
Record.load_u8(value: Record.Value, path: string) -> Record.Loaded[u8]
```

Loads a `u8` from an `:int` or `:uint` value that fits in `u8`.

```el
match Record.load_u8({:int, 300}, "size") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints size: 300 does not fit in u8.
```

### Record.load_u16

```el
Record.load_u16(value: Record.Value, path: string) -> Record.Loaded[u16]
```

Loads a `u16` from an `:int` or `:uint` value that fits in `u16`.

```el
match Record.load_u16({:int, 70000}, "size") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints size: 70000 does not fit in u16.
```

### Record.load_u32

```el
Record.load_u32(value: Record.Value, path: string) -> Record.Loaded[u32]
```

Loads a `u32` from an `:int` or `:uint` value that fits in `u32`.

```el
match Record.load_u32({:int, 5000000000}, "size") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints size: 5000000000 does not fit in u32.
```

### Record.load_u64

```el
Record.load_u64(value: Record.Value, path: string) -> Record.Loaded[u64]
```

Loads a `u64` from an `:int` or `:uint` value that fits in `u64`.

```el
match Record.load_u64({:int, -1}, "size") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints size: -1 does not fit in u64.
```

### Record.load_usize

```el
Record.load_usize(value: Record.Value, path: string) -> Record.Loaded[usize]
```

Loads a `usize` from an `:int` or `:uint` value that fits in `usize`.

```el
match Record.load_usize({:int, -1}, "size") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints size: -1 does not fit in usize.
```

### Record.load_f32

```el
Record.load_f32(value: Record.Value, path: string) -> Record.Loaded[f32]
```

Loads an `f32`. A float rounds to the nearest `f32`. An integer is accepted only
when `f32` holds it exactly.

```el
match Record.load_f32({:int, 16777217}, "ratio") do
	{:ok, value} -> IO.println(Format.float(f64(value), 2))
	{:error, _, message} -> IO.println(message)
end
# Prints ratio: 16777217 does not convert exactly to f32.
```

### Record.load_f64

```el
Record.load_f64(value: Record.Value, path: string) -> Record.Loaded[f64]
```

Loads an `f64`. An integer is accepted only when `f64` holds it exactly.

```el
match Record.load_f64({:int, 2}, "ratio") do
	{:ok, value} -> IO.println(Format.float(value, 2))
	{:error, _, message} -> IO.println(message)
end
# Prints 2.00.
```

### Record.load_string

```el
Record.load_string(value: Record.Value, path: string) -> Record.Loaded[string]
```

Loads a `string` from a `:string` value.

```el
match Record.load_string(:null, "name") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints name: expected a string, found null.
```

### Record.load_bytes

```el
Record.load_bytes(value: Record.Value, path: string) -> Record.Loaded[bytes]
```

Loads `bytes` from a `:bytes` value. Base64 text is turned into bytes by
`load_json`, not here.

```el
match Record.load_bytes({:string, "AQID"}, "cover") do
	{:ok, data} -> IO.println(Bytes.byte_size(data))
	{:error, _, message} -> IO.println(message)
end
# Prints cover: expected bytes, found a string.
```

### Record.load_atom

```el
Record.load_atom(value: Record.Value, path: string, names: [string]) -> Record.Loaded[string]
```

Loads an atom's name from an `:atom` value, accepting only a name in `names`.
Returns the name without the colon.

```el
match Record.load_atom({:atom, "gone"}, "status", ["draft", "published"]) do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints status: expected one of :draft, :published, found :gone.
```

### Record.load_option

```el
Record.load_option[T](value: Record.Value, path: string, load: (Record.Value, string) -> Record.Loaded[T]) -> Record.Loaded[Option[T]]
```

Loads an option: `:null` is `:none`, and anything else is loaded with `load`.

```el
match Record.load_option(:null, "email", Record.load_string) do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints :none.
```

### Record.load_list

```el
Record.load_list[T](value: Record.Value, path: string, load: (Record.Value, string) -> Record.Loaded[T]) -> Record.Loaded[[T]]
```

Loads a list, loading each item with `load`. The path of item `i` is `path[i]`.

```el
tags: Record.Value = {:list, %Record.Items{values: [{:string, "el"}, {:int, 1}]}}
match Record.load_list(tags, "tags", Record.load_string) do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints tags[1]: expected a string, found an integer.
```

### Record.load_map

```el
Record.load_map[T](value: Record.Value, path: string, load: (Record.Value, string) -> Record.Loaded[T]) -> Record.Loaded[Map[string, T]]
```

Loads a map with string keys from a row, keeping the row's order. The path of the
value under `key` is `path.key`.

```el
scores = Record.dump_map(%{"math" => 90}, Record.dump_i64)
match Record.load_map(scores, "scores", Record.load_i64) do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.println(message)
end
# Prints %{"math" => 90}.
```

### Record.load_record

```el
Record.load_record[T](value: Record.Value, path: string, codec: Record.Codec[T]) -> Record.Loaded[T]
```

Loads a value of a `Record` type from a row with `codec`. An error inside the row
gets `path.` in front of its message.

```el
@derive [Record]
struct Point do
	x: i64
	y: i64
end

codec: Record.Codec[Point] = Record.codec()
origin: Record.Value = {:row, %Record.Row{entries: [{"x", {:int, 0}}]}}
match Record.load_record(origin, "origin", codec) do
	{:ok, point} -> IO.println(point.x)
	{:error, _, message} -> IO.println(message)
end
# Prints origin.y: missing required field.
```
