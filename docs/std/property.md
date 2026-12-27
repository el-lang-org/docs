# Property

`Property` checks a rule on many generated inputs instead of a few chosen ones.
Call it from an ordinary `test_*` function. When an input breaks the rule, the
module reduces it to a small one that still does and reports that one.

```el
module Lists

private fn digits(source: Property.Source) -> {[i64], Property.Source} do
	Property.list(source, 20, fn next -> Property.integer(next, 0, 9) end)
end

fn test_reverse_twice() -> Assert.Result do
	Property.check(digits, fn values ->
		Assert.equal(List.reverse(List.reverse(values)), values)
	end)
end

fn test_reverse_changes_nothing() -> Assert.Result do
	Property.check(digits, fn values ->
		Assert.equal(List.reverse(values), values)
	end)
end
```

The first property holds. The second is wrong, and `el test` shows the smallest
list that proves it:

```text
ok    Sample.Lists.test_reverse_twice
FAIL  Sample.Lists.test_reverse_changes_nothing: failed for [1, 0]: [0, 1] != [1, 0] (case 1 of 100, seed 0)
```

## Generators

A generator is a function from a `Property.Source` to `{value, next_source}`.
Build one from the functions on this page and pass each source on to the next
draw, as with [Random](/std/random):

```el
@derive [Eq, Show]
struct Point do
	x: i64
	y: i64
end

fn point(source: Property.Source) -> {Point, Property.Source} do
	{x, source} = Property.integer(source, -100, 100)
	{y, source} = Property.integer(source, -100, 100)
	{%Point{x, y}, source}
end
```

A source records every number drawn from it. To reduce an input, `check` runs
the generator again on fewer and smaller numbers, so your types need no
reduction code and a reduced input is always one that the generator can make.
Two rules keep that working:

- The same draws must give the same value. Use no other randomness, clock, or
  file in a generator.
- A draw of 0 should give the simplest value.

## Check a property

### Property.check

```el
Property.check[A: Show](generate: (Property.Source) -> {A, Property.Source}, property: (A) -> Assert.Result) -> Assert.Result
```

Checks `property` on 100 inputs made by `generate`. Returns `:ok` when it holds
for all of them. Otherwise returns `{:error, message}` with the reduced input,
the property's own message for that input, the number of the case that failed,
and the seed. Reducing runs `property` at most 1000 times more. The inputs are
the same in every run: this is `check_with(0, 100, generate, property)`.

```el
fn small(source: Property.Source) -> {i64, Property.Source} do
	Property.integer(source, -1000, 1000)
end

fn test_double_is_even() -> Assert.Result do
	Property.check(small, fn n -> Assert.equal((n * 2) % 2, 0) end)
end
```

A property that crashes, for example on an integer overflow, ends the test's
process. The report then shows the crash but not the input, and nothing is
reduced.

### Property.check_with

```el
Property.check_with[A: Show](seed: u64, cases: usize, generate: (Property.Source) -> {A, Property.Source}, property: (A) -> Assert.Result) -> Assert.Result
```

Checks `property` as `check` does, on `cases` inputs chosen by `seed`. The same
seed gives the same inputs, so the seed and case number in a failure message
repeat it. Pass `Random.entropy()` as the seed for new inputs in every run. With
0 cases the result is `:ok`.

```el
fn word(source: Property.Source) -> {string, Property.Source} do
	Property.string(source, 12)
end

fn test_reverse_keeps_length() -> Assert.Result do
	Property.check_with(7, 5000, word, fn text ->
		Assert.equal(String.byte_size(String.reverse(text)), String.byte_size(text))
	end)
end
```

## Draw values

### Property.bool

```el
Property.bool(source: Property.Source) -> {bool, Property.Source}
```

Draws `false` or `true`, each half of the time. Reduces to `false`.

```el
fn flags(source: Property.Source) -> {{bool, bool}, Property.Source} do
	{left, source} = Property.bool(source)
	{right, source} = Property.bool(source)
	{{left, right}, source}
end
```

### Property.integer

```el
Property.integer(source: Property.Source, min: i64, max: i64) -> {i64, Property.Source}
```

Draws an integer from `min` to `max`, both included. The two ends and the
numbers near 0, or near the end that is nearest to 0, come up more often than
the rest. Reduces toward 0, or toward that end. A `min` above `max` is an
unrecoverable failure. Convert the result for another integer type:

```el
fn any_byte(source: Property.Source) -> {u8, Property.Source} do
	{n, source} = Property.integer(source, 0, 255)
	{u8(n), source}
end
```

### Property.natural

```el
Property.natural(source: Property.Source, max: u64) -> {u64, Property.Source}
```

Draws an integer from 0 to `max`, both included. 0, `max`, and small numbers
come up more often than the rest. Reduces toward 0.

```el
fn any_u64(source: Property.Source) -> {u64, Property.Source} do
	Property.natural(source, 18446744073709551615)
end
```

### Property.pick

```el
Property.pick[A](source: Property.Source, items: [A]) -> {A, Property.Source}
```

Draws one of `items`, each equally often. Reduces toward the first item. An
empty list is an unrecoverable `index_out_of_bounds` failure. With a list of
generators, `pick` chooses which one to run:

```el
fn separator(source: Property.Source) -> {string, Property.Source} do
	Property.pick(source, [",", ";", " "])
end

fn letters(source: Property.Source) -> {string, Property.Source} do
	Property.string(source, 5)
end

fn token(source: Property.Source) -> {string, Property.Source} do
	{generate, source} = Property.pick(source, [separator, letters])
	generate(source)
end
```

### Property.list

```el
Property.list[A](source: Property.Source, max_length: usize, generate: (Property.Source) -> {A, Property.Source}) -> {[A], Property.Source}
```

Draws a list of up to `max_length` items, each drawn by `generate`. Lengths from
0 to `max_length` all come up. Reduces by dropping items and reducing the ones
that are left.

```el
fn scores(source: Property.Source) -> {[i64], Property.Source} do
	Property.list(source, 20, fn next -> Property.integer(next, 0, 9) end)
end
```

### Property.rune

```el
Property.rune(source: Property.Source) -> {rune, Property.Source}
```

Draws a Unicode scalar value. Three in four are printable ASCII. The others are
often NUL, a line ending, a combining mark, or a joiner, and otherwise come from
the whole range. Reduces toward `a`.

```el
fn letter_pair(source: Property.Source) -> {{rune, rune}, Property.Source} do
	{left, source} = Property.rune(source)
	{right, source} = Property.rune(source)
	{{left, right}, source}
end
```

### Property.string

```el
Property.string(source: Property.Source, max_length: usize) -> {string, Property.Source}
```

Draws a string of up to `max_length` code points, each drawn by `rune`. Reduces
by dropping code points and reducing the others toward `a`. For strings over a
small alphabet, join picked ones instead:

```el
fn csv_line(source: Property.Source) -> {string, Property.Source} do
	{parts, source} = Property.list(source, 8, fn next ->
		Property.pick(next, ["a", ",", " "])
	end)
	{Enum.join(parts, ""), source}
end

fn label(source: Property.Source) -> {string, Property.Source} do
	Property.string(source, 40)
end
```
