# String

`string` always contains valid UTF-8. Integer indexing is not supported; use
these functions instead.

## Functions

### String.byte_size

```el
String.byte_size(text: string) -> usize
```

Returns the number of bytes in the UTF-8 encoding. It is O(1):

```el
count = String.byte_size("hellö")   # 6
```

### String.length

```el
String.length(text: string) -> usize
```

Returns the number of Unicode grapheme clusters. It is generally O(n):

```el
count = String.length("hellö")   # 5
```

### String.empty

```el
String.empty(text: string) -> bool
```

Returns `true` when the string has no bytes. It is equivalent to
`String.byte_size(text) == 0`:

```el
String.empty("")     # true
String.empty("a")    # false
```

### String.downcase

```el
String.downcase(text: string) -> string
```

Returns the text in lowercase, with the Unicode 17.0.0 mappings. The result can
be longer than the input. The mapping ignores locale and context, so a final
Greek sigma becomes `σ`, not `ς`:

```el
String.downcase("CAFÉ")     # "café"
String.downcase("Hello")    # "hello"
```

### String.upcase

```el
String.upcase(text: string) -> string
```

Returns the text in uppercase, with the Unicode 17.0.0 mappings. The result can
be longer than the input. Characters with no mapping are copied unchanged, and
the mapping ignores locale:

```el
String.upcase("café")      # "CAFÉ"
String.upcase("Straße")    # "STRASSE"
```

### String.capitalize

```el
String.capitalize(text: string) -> string
```

Returns the text with its first codepoint in titlecase and the rest in lowercase.
Titlecase is uppercase except for a few digraphs and ligatures:

```el
String.capitalize("hELLO wORLD")   # "Hello world"
String.capitalize("")              # ""
```

### String.contains

```el
String.contains(text: string, pattern: string) -> bool
```

Performs an exact, case-sensitive substring search over UTF-8 bytes. The empty
pattern is contained in every string:

```el
String.contains("café", "fé")   # true
String.contains("abc", "")      # true
String.contains("abc", "z")     # false
```

### String.starts_with

```el
String.starts_with(text: string, prefix: string) -> bool
```

Returns `true` when the text begins with `prefix`, compared byte for byte. Every
string starts with the empty prefix:

```el
String.starts_with("hello", "he")   # true
String.starts_with("Hello", "he")   # false
```

### String.ends_with

```el
String.ends_with(text: string, suffix: string) -> bool
```

Returns `true` when the text ends with `suffix`, compared byte for byte. Every
string ends with the empty suffix:

```el
String.ends_with("main.ell", ".ell")   # true
```

### String.split

```el
String.split(text: string, separator: string = " ") -> [string]
```

Separates from left to right at exact, non-overlapping separator matches. It
preserves leading, trailing, and adjacent empty fields. The separator defaults
to a single ASCII space, so `String.split("one two")` returns `["one", "two"]`.
An empty separator performs no split and returns a one-element list containing
the source:

```el
String.split("a,,b,", ",")   # ["a", "", "b", ""]
String.split("abc", "/")     # ["abc"]
String.split("abc", "")      # ["abc"]
String.split("one two")      # ["one", "two"]
```

### String.replace

```el
String.replace(text: string, pattern: string, replacement: string) -> string
```

Consumes exact, non-overlapping UTF-8 matches from left to right, replacing each
with `replacement`. An empty pattern is a no-op and leaves the source unchanged:

```el
String.replace("a,b,c", ",", "-")   # "a-b-c"
String.replace("aaa", "aa", "b")    # "ba" — non-overlapping, left to right
String.replace("abc", "", "-")      # "abc"
```

Use `String.graphemes` when the desired unit is a Unicode extended grapheme
cluster rather than a literal separator match.

### String.replace_prefix

```el
String.replace_prefix(text: string, prefix: string, replacement: string) -> string
```

Replaces a leading `prefix`, or returns the text unchanged when it does not start
with it. An empty `prefix` always matches, so `replacement` is prepended:

```el
String.replace_prefix("v1.0", "v", "")   # "1.0"
String.replace_prefix("1.0", "v", "")    # "1.0"
```

### String.replace_suffix

```el
String.replace_suffix(text: string, suffix: string, replacement: string) -> string
```

Replaces a trailing `suffix`, or returns the text unchanged when it does not end
with it. An empty `suffix` always matches, so `replacement` is appended:

```el
String.replace_suffix("main.ell", ".ell", ".o")   # "main.o"
```

### String.trim

```el
String.trim(text: string) -> string
```

Removes leading and trailing Unicode whitespace: spaces, tabs, line breaks,
no-break spaces, and the like:

```el
String.trim("  hi\n")   # "hi"
```

### String.trim_leading

```el
String.trim_leading(text: string) -> string
```

Removes leading Unicode whitespace, as `String.trim` defines it:

```el
String.trim_leading("  hi ")   # "hi "
```

### String.trim_trailing

```el
String.trim_trailing(text: string) -> string
```

Removes trailing Unicode whitespace, as `String.trim` defines it:

```el
String.trim_trailing("  hi \n")   # "  hi"
```

### String.pad_leading

```el
String.pad_leading(text: string, count: usize, padding: string) -> string
```

Pads the text on the left until it is `count` grapheme clusters long. `padding`
repeats from its start and is cut to fit. Returns the text itself when it is
already long enough or `padding` is empty:

```el
String.pad_leading("7", 3, "0")      # "007"
String.pad_leading("abc", 6, "12")   # "121abc"
```

The text and the padding are counted apart, so a padding that joins a
neighbouring cluster, such as a lone combining mark, leaves the result shorter.
[Format.pad_left](/std/format#format-pad-left) repeats a fill of several
graphemes whole instead of cutting it.

### String.pad_trailing

```el
String.pad_trailing(text: string, count: usize, padding: string) -> string
```

Pads the text on the right, with the same counting as `String.pad_leading`:

```el
String.pad_trailing("ab", 4, ".")   # "ab.."
```

### String.repeat

```el
String.repeat(text: string, count: usize) -> string
```

Returns the text repeated `count` times. A count of 0 gives `""`. A result whose
size overflows `usize` or cannot be allocated is an unrecoverable failure:

```el
String.repeat("ab", 3)   # "ababab"
```

### String.reverse

```el
String.reverse(text: string) -> string
```

Returns the grapheme clusters in reverse order, so combining marks and emoji
sequences stay whole:

```el
String.reverse("héllo")   # "olléh"
```

### String.slice

```el
String.slice(text: string, start: usize, count: usize) -> string
```

Returns at most `count` grapheme clusters, starting at the zero-based cluster
index `start`. Returns `""` when `start` is at or past the end. Indexes count
clusters, not bytes or codepoints:

```el
String.slice("héllo", 1, 3)   # "éll"
String.slice("héllo", 9, 3)   # ""
```

### String.at

```el
String.at(text: string, index: usize) -> Option[string]
```

Returns the grapheme cluster at the zero-based cluster index `index`, or `:none`
when it is at or past the end:

```el
String.at("héllo", 1)   # {:some, "é"}
String.at("héllo", 5)   # :none
```

### String.first

```el
String.first(text: string) -> Option[string]
```

Returns the first grapheme cluster, or `:none` for `""`:

```el
String.first("héllo")   # {:some, "h"}
```

### String.last

```el
String.last(text: string) -> Option[string]
```

Returns the last grapheme cluster, or `:none` for `""`. It walks the whole string:

```el
String.last("héllo")   # {:some, "o"}
```

### String.to_integer

```el
String.to_integer(text: string, base: i64) ->
	{:ok, i64} | {:error, String.ToIntegerErrorReason, string}
```

Converts all of `text` to an `i64`. `base` must be an `i64` between 2 and 36.
A direct call may omit it to use base 10. The input remains unchanged.

```el
String.to_integer("42")      # {:ok, 42}
String.to_integer("-2A", 16) # {:ok, -42}
"101" |> String.to_integer(2) # {:ok, 5}
```

Uses the signed ASCII digit rules of [Integer.parse](/std/integer#integer-parse).
Whitespace, underscores, and trailing text are invalid. Radix prefixes receive
no special treatment.
`String.ToIntegerErrorReason` is
`:invalid_base | :invalid_integer | :out_of_range`.

Checks the base first, then complete syntax, then range. Trailing text returns
`:invalid_integer` even when the numeric prefix would overflow.
A syntactically valid value outside `i64` returns `:out_of_range`.
Messages describe failures without copying the input and are not a stable
machine format. Invalid text returns an error value without terminating the actor.

```el
match String.to_integer("42kg") do
	{:ok, value} -> IO.println(value)
	{:error, :invalid_integer, _} -> IO.report("expected a whole integer")
	{:error, _, message} -> IO.report(message)
end
```

Function values keep the declared two-argument type. For a one-argument decimal
callback, use `fn text: string -> String.to_integer(text) end`.

### String.to_float

```el
String.to_float(text: string) ->
	{:ok, f64} | {:error, String.ToFloatErrorReason, string}
```

Converts all of `text` to an `f64`. Requires ASCII digits on both sides of a
decimal point, with an optional leading sign and optional complete exponent.
The input remains unchanged. Unlike [Float.parse](/std/float#float-parse),
integer-looking text and exponent-only forms such as `1e3` are invalid.

```el
String.to_float("1.25e2") # {:ok, 125.0}
String.to_float("-0.5")   # {:ok, -0.5}

match String.to_float("12") do
	{:ok, value} -> IO.println(Format.float(value, 1))
	{:error, :invalid_float, _} -> IO.report("expected a decimal point")
	{:error, :out_of_range, message} -> IO.report(message)
end
```

`String.ToFloatErrorReason` is `:invalid_float | :out_of_range`.
Invalid syntax or trailing text returns `:invalid_float` before any range
check. Whitespace, nonfinite spellings, `.5`, and `1.` are invalid.
A complete value that rounds to infinity returns `:out_of_range`.

Rounding follows [Float.parse](/std/float#float-parse), including finite
subnormals and underflow to signed zero. Invalid text returns an error value
without terminating the actor. Messages describe failures without copying the
input and are not a stable machine format.

### String.bytes

```el
String.bytes(text: string) -> bytes
```

Returns the first-class immutable UTF-8 byte sequence. It may share the
string's immutable storage:

```el
data = String.bytes(text)
```

### String.codepoints

```el
String.codepoints(text: string) -> [rune]
```

Eagerly returns Unicode scalar values in source order:

```el
codepoints: [rune] = String.codepoints(text)
```

### String.graphemes

```el
String.graphemes(text: string) -> [string]
```

Eagerly returns one valid string per extended Unicode grapheme cluster in source
order. Returned strings may share immutable source storage:

```el
graphemes: [string] = String.graphemes(text)
```

### String.codepoint_view

```el
String.codepoint_view(text: string) -> String.CodepointView
```

Lazily iterates `rune` values for allocation-sensitive or early-terminating
traversal:

```el
for codepoint in String.codepoint_view(text) do
	inspect_codepoint(codepoint)
end
```

### String.grapheme_view

```el
String.grapheme_view(text: string) -> String.GraphemeView
```

Lazily iterates grapheme-cluster string slices:

```el
for grapheme in String.grapheme_view(text) do
	inspect_grapheme(grapheme)
end
```

### String.from_bytes

```el
String.from_bytes(data: bytes) -> {:ok, string} | {:error, :invalid_utf8, string}
```

Validates the byte sequence as UTF-8:

```el
match String.from_bytes(data) do
	{:ok, text} -> IO.println(text)
	{:error, :invalid_utf8, message} -> IO.report(message)
end
```

An invalid sequence returns a human-readable message with its zero-based byte
offset. An incomplete final sequence reports where that sequence begins. The
message wording can change; the byte offset has no separate public accessor.

## Notes

EL performs no implicit normalization, case folding, or locale tailoring before
segmentation. The case functions use the Unicode 17.0.0 mappings. Searching and
replacing match exact UTF-8 bytes. None of them depends on the host locale. The
default UAX #29 rules operate directly on the source scalar sequence.
