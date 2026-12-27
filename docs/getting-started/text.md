# Strings, bytes, and bitstrings

## Four distinct text types

`string` always contains valid UTF-8. It is distinct from raw `bytes`, arbitrary
length `bits`, and a single Unicode scalar value (`rune`). These operations make
the unit of inspection explicit:

```el
byte_count = String.byte_size(text)
grapheme_count = String.length(text)

for byte in String.bytes(text) do
	inspect_byte(byte)
end

codepoints: [rune] = String.codepoints(text)
graphemes: [string] = String.graphemes(text)

for grapheme in graphemes do
	IO.println(grapheme)
end
```

The plural functions favor direct use and return ordinary eager collections.
Allocation-sensitive traversal uses explicitly named views:

```el
for codepoint in String.codepoint_view(text) do
	inspect_codepoint(codepoint)
end

for grapheme in String.grapheme_view(text) do
	inspect_grapheme(grapheme)
end
```

::: tip
`String.length` counts Unicode grapheme clusters, not bytes or code points.
Integer indexing such as `text[i]` is invalid — EL strings are not indexable.
:::

## Predicates and splitting

Basic predicates, transformation, and separator operations make common
validation and parsing intent explicit:

```el
if String.empty(text) == false and String.contains(text, "@") do
	fields: [string] = String.split(text, "@")
end
```

- `String.empty(text)` is equivalent to `String.byte_size(text) == 0`.
- `String.contains(text, pattern)` performs an exact, case-sensitive substring
  search over UTF-8 bytes; the empty pattern is contained in every string.
- `String.starts_with(text, prefix)` and `String.ends_with(text, suffix)` compare
  byte for byte.
- `String.downcase(text)`, `String.upcase(text)`, and `String.capitalize(text)` use
  the bundled Unicode mappings and are independent of the host locale.
- `String.trim(text)` removes Unicode whitespace at both ends; `trim_leading` and
  `trim_trailing` remove it at one.
- `String.replace(text, pattern, replacement)` consumes exact, non-overlapping
  UTF-8 matches from left to right; an empty pattern leaves the source
  unchanged.
- `String.split(text, separator)` separates from left to right at exact,
  non-overlapping matches and preserves leading, trailing, and adjacent empty
  fields. The separator defaults to a single ASCII space, so
  `String.split("one two")` returns `["one", "two"]`.

```el
String.split("a,,b,", ",")    # ["a", "", "b", ""]
String.split("abc", "/")      # ["abc"]
String.split("abc", "")       # ["abc"] — empty separator does no split
String.split("one two")       # ["one", "two"] — defaults to " "
String.downcase("CAFÉ")       # "café"
String.replace("a,b,c", ",", "-")   # "a-b-c"
String.trim("  hi\n")         # "hi"
Enum.join(["a", "b"], ", ")   # "a, b"
```

`String.slice`, `String.at`, `String.first`, and `String.last` count grapheme
clusters, so they never cut a character in half. `String.reverse` keeps clusters
whole too:

```el
String.slice("héllo", 1, 3)   # "éll"
String.at("héllo", 1)         # {:some, "é"}
String.reverse("héllo")       # "olléh"
```

The [String reference](/std/string) lists padding, repetition, and prefix and suffix
replacement.

Use `String.graphemes` when the desired unit is a Unicode extended grapheme
cluster rather than a literal separator match.

## Parse numbers from text

Use `String.to_integer` or `String.to_float` when the entire string must be a
number. Invalid text returns `{:error, reason, message}`:

```el
String.to_integer("42")      # {:ok, 42}
String.to_integer("FF", 16)  # {:ok, 255}
String.to_float("1.25e2")    # {:ok, 125.0}

match String.to_integer("42kg") do
	{:ok, value} -> IO.println(value)
	{:error, _, message} -> IO.report(message)
end
```

Use `Integer.parse` or `Float.parse` when you need the unconsumed suffix:

```el
Integer.parse("-2Akg", 16) # {-42, "kg"}
Float.parse("12.5ms")     # {12.5, "ms"}
Float.parse("12")         # {12.0, ""}
```

Integer calls default to base 10. An explicit base ranges from 2 through 36.
Neither parser skips whitespace or recognizes radix prefixes or underscores.
`String.to_float` requires digits on both sides of a decimal point, so `"12"`
and `"1e3"` are invalid there. `Float.parse` accepts both as prefixes.

See [Integer](/std/integer), [Float](/std/float), and
[String](/std/string#string-to-integer) for syntax, range limits, and error reasons.

## Unicode

All grapheme APIs use EL v1's bundled Unicode 17.0.0 data and the untailored
default extended-grapheme rules from UAX #29 revision 47. Results do not depend
on the host locale or installed Unicode libraries, and they do not normalize or
case-fold the source text.

## Building text and binary data

Use `Buffer` to avoid repeated immutable concatenation when building text or
binary data. `Buffer` is a value-semantic growable builder:

```el
mut buffer = Buffer.new()
buffer := Buffer.append_string(buffer, "hello")
buffer := Buffer.append_byte(buffer, 0x20)
buffer := Buffer.append_string(buffer, "world")

match Buffer.to_string(buffer) do
	{:ok, text} -> IO.println(text)
	{:error, :invalid_utf8, message} -> IO.report(message)
end
```

- `Buffer.to_bytes` always succeeds.
- `Buffer.to_string` validates UTF-8 and returns `{:error, :invalid_utf8, message}`
  on failure. The message includes the zero-based byte offset of the first
  invalid sequence.
- Distinct `append_byte`, `append_bytes`, and `append_string` functions avoid
  overloading, and previously returned values remain unchanged.

## Bytes

`bytes` is raw binary data. `Bytes.byte_size` is O(1), `Bytes.slice` is
bounds-checked and may share immutable backing storage, and `Bytes.from_list` /
`Bytes.to_list` convert between `bytes` and `[u8]` in O(n):

```el
byte_count = Bytes.byte_size(data)
sliced = Bytes.slice(data, 1, 4)
copied_bytes = Bytes.from_list(Bytes.to_list(data))
```

See the [`Bytes`](/std/bytes), [`Bits`](/std/bits), [`String`](/std/string),
and [`Buffer`](/std/buffer) references for the complete function listings.

## Bitstrings

V1 `<<...>>` construction produces `bytes`, and its bitstring patterns consume
`bytes`. Integer segments use literal byte-aligned widths from 8 through 64
bits; byte segments may use a dynamic size measured in bytes:

```el
packet = <<version::unsigned-big-size(8),
	length::unsigned-big-size(16),
	payload::bytes>>

match packet do
	<<version::unsigned-big-size(8),
		length::unsigned-big-size(16),
		payload::bytes-size(usize(length))>> -> process(version, payload)
	_ -> IO.report("invalid packet")
end
```

Construction checks integer ranges and exact sized-byte lengths without
truncation or padding. Integer pattern captures are `u64` when unsigned and
`i64` when signed. Arbitrary-length `bits` remain useful for non-byte-aligned
work:

```el
all: bits = Bytes.to_bits(packet)
header: bits = Bits.slice(all, 0, 12)
first: bool = header[0]

match Bits.to_bytes(header) do
	{:some, data} -> consume(data)
	:none -> IO.report("not byte-aligned")
end
```

`Bits.slice` and indexing are bounds-checked. Bit index zero is the
most-significant bit of the first source byte, and `++` concatenates bit
sequences. Float, UTF, explicit-unit, and non-byte-aligned source segments are
post-v1.

## Interpolation and formatting

`#{expression}` formats a value through `Show` inside a string. Use `\#{` for
a literal interpolation opener. Nested expressions can contain their own
string literals:

```el
count: usize = 3
IO.println("loaded #{count} items")
IO.println("status: #{String.downcase("READY")}")
```

Floats have no `Show`; format them explicitly. Width and precision are library
functions rather than interpolation specifiers:

```el
IO.println("pi = #{Format.float(Math.pi(), 2)}")
IO.println(Format.pad_left("42", 5, "0"))
```

See [Format](/std/format) for padding and precision, and [JSON](/std/json) for
reading, building, and writing JSON.
