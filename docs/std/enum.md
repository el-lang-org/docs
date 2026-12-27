# Enum

Generic collection traversal lives in `Enum`. Call sites do not write protocol
constraints; every `Enum` function except `join` works over any `I: Iterable`. Each
signature below uses `I: Iterable`; additional bounds are stated where needed.
`A` and `B` denote accumulator and mapped-result types.

## Functions

### Enum.count

```el
Enum.count[I: Iterable](values: I) -> usize
```

Returns the number of items. The size of an array, a slice, `bytes`, and a map is
read directly; for any other iterable `count` visits every item.

```el
count = Enum.count([10, 20, 30])   # 3
total_words = Enum.count(words)
```

### Enum.frequencies

```el
Enum.frequencies[I: Iterable](values: I) -> Map[Iterable.Item[I], usize]
```

Traverses once in iterable order and returns a map with one entry per distinct
item, counting duplicate occurrences as `usize` values. The item type must
satisfy `Eq` and `Hash`. A generic function that calls it takes `[A]` with the
bounds `A: Eq + Hash`:

```el
counts: Map[string, usize] = Enum.frequencies(["a", "b", "a"])
# %{"a" => 2, "b" => 1}
```

### Enum.join

```el
Enum.join[A: Show](values: [A], separator: string) -> string
```

Converts each element to text with `Show` and joins the results in order, with
`separator` between neighbours. A string element's text is the string itself.
Returns `""` for `[]`. It takes a list only; convert another iterable with
`Enum.to_list` first.

```el
Enum.join(["a", "b", "c"], ", ")   # "a, b, c"
Enum.join([1, 2, 3], "")           # "123"
```

### Enum.at

```el
Enum.at[I: Iterable](values: I, index: usize) -> Option[Iterable.Item[I]]
```

Finds the item at a zero-based `usize` position. Returns `{:some, item}` when
that position exists, `:none` otherwise, and stops after finding the requested
item. An array, a slice, and `bytes` are read without a traversal. An array, a slice, and `bytes` are read without a traversal.

```el
second: Option[i64] = Enum.at([10, 20, 30], 1)   # {:some, 20}
missing: Option[i64] = Enum.at([10, 20, 30], 3)   # :none

match Enum.at(scores, 0) do
	{:some, first} -> IO.println(first)
	:none -> IO.println("no scores")
end
```

### Enum.to_list

```el
Enum.to_list[I: Iterable](values: I) -> [Iterable.Item[I]]
```

Converts the iterable to a list. `to_list` always returns a list because v1 has
no higher-kinded abstraction for reconstructing an arbitrary input container.

```el
entries: [i64] = Enum.to_list(#[1, 2, 3])   # [1, 2, 3]
byte_list: [u8] = Enum.to_list(data)
```

### Enum.map

```el
Enum.map[I: Iterable, B](values: I, function: (Iterable.Item[I]) -> B) -> [B]
```

Returns a list where each element is the result of applying `function` to each
item, in the iterable's order.

```el
fn square(value: i64) -> i64 do
	value * value
end

squares: [i64] = Enum.map([1, 2, 3], square)   # [1, 4, 9]
```

### Enum.filter

```el
Enum.filter[I: Iterable](values: I, predicate: (Iterable.Item[I]) -> bool) ->
	[Iterable.Item[I]]
```

Returns the items for which `predicate` is `true`, in the iterable's order.

```el
fn is_positive(value: i64) -> bool do
	value > 0
end

positive: [i64] = Enum.filter([-2, 0, 3], is_positive)   # [3]
```

### Enum.reduce

```el
Enum.reduce[I: Iterable, A](values: I, initial: A,
	reducer: (Iterable.Item[I], A) -> A) -> A
```

Calls `reducer(item, accumulator)` once per item in iterable order, starting
from `initial`. Returns the final accumulator, or `initial` for an empty input.
The accumulator and result have the same type `A`.

```el
# Returns accumulator * 10 + digit for a decimal digit from 0 through 9.
# Fails on i64 overflow.
fn append_digit(digit: i64, accumulator: i64) -> i64 do
	accumulator * 10 + digit
end

number = Enum.reduce([1, 2, 3], 0, append_digit) # 123
```

The callback now receives the item first. Update older accumulator-first
callbacks to `fn item, accumulator -> ... end`. The call's argument order
remains `Enum.reduce(values, initial, reducer)`.

### Enum.reduce_while

```el
Enum.reduce_while[I: Iterable, A](values: I, initial: A,
	reducer: (Iterable.Item[I], A) -> {:cont, A} | {:halt, A}) -> A
```

Calls `reducer(item, accumulator)` in iterable order. `{:cont, next_state}`
continues with that state. `{:halt, final_state}` returns its payload
immediately, without another callback or cursor advance. Exhaustion returns
the last continued state. Empty input returns `initial` without a callback.

```el
total = Enum.reduce_while([1, 2, 3, 4], 0, fn item, sum ->
	if item == 3 do {:halt, sum} else {:cont, sum + item} end
end) # 3
```

The initial state, both control payloads, and result have one fixed type `A`.
For a state that can hold success or failure, annotate `initial` with the full
union type. A named callback must declare the exact result type
`{:cont, A} | {:halt, A}`, even when it always continues. Invalid control tags,
bare state results, and incompatible payloads fail type checking.

A `return` inside the callback exits only that callback. Stopping the reduction
requires `:halt`.

### Enum.each

```el
Enum.each[I: Iterable](values: I, function: (Iterable.Item[I]) -> unit) -> unit
```

Visits every item for its effect and returns `unit`.

```el
fn print_line(line: string) do
	IO.println(line)
end

Enum.each(["one", "two"], print_line)   # prints "one" then "two"
```

### Enum.any

```el
Enum.any[I: Iterable](values: I, predicate: (Iterable.Item[I]) -> bool) -> bool
```

Returns `true` if `predicate` holds for at least one item. `any` stops as soon
as the result is known.

```el
fn is_positive(value: i64) -> bool do
	value > 0
end

has_positive = Enum.any([-2, -1, 3], is_positive)   # true
```

### Enum.all

```el
Enum.all[I: Iterable](values: I, predicate: (Iterable.Item[I]) -> bool) -> bool
```

Returns `true` if `predicate` holds for every item. `all` stops as soon as the
result is known.

```el
fn is_positive(value: i64) -> bool do
	value > 0
end

all_positive = Enum.all([1, 2, 3], is_positive)   # true
```

### Enum.reject

```el
Enum.reject[I: Iterable](values: I, predicate: (Iterable.Item[I]) -> bool) ->
  [Iterable.Item[I]]
```

Returns the items for which `predicate` is false, in order. It is the
complement of `filter`.

```el
odd = Enum.reject([1, 2, 3, 4], fn n -> n % 2 == 0 end)   # [1, 3]
```

### Enum.find

```el
Enum.find[I: Iterable](values: I, predicate: (Iterable.Item[I]) -> bool) ->
  Option[Iterable.Item[I]]
```

Returns `{:some, item}` for the first item that satisfies `predicate`, or
`:none` when none does, including for an empty `values`. It stops at the match,
so it also works on an unbounded `Iterable`.

```el
Enum.find([1, 2, 3], fn n -> n > 1 end)   # {:some, 2}
Enum.find([1, 2, 3], fn n -> n > 5 end)   # :none
```

### Enum.count_if

```el
Enum.count_if[I: Iterable](values: I, predicate: (Iterable.Item[I]) -> bool) ->
  usize
```

Returns how many items satisfy `predicate`. It visits every item and returns 0
for an empty `values`. `Enum.count` counts all items.

```el
big = Enum.count_if([1, 2, 3], fn n -> n > 1 end)   # 2
```

### Enum.with_index

```el
Enum.with_index[I: Iterable](values: I) -> [{Iterable.Item[I], usize}]
```

Pairs each item with its zero-based position, in order.

```el
Enum.with_index(["a", "b"])   # [{"a", 0}, {"b", 1}]
```

### Enum.take

```el
Enum.take[I: Iterable](values: I, count: usize) -> [Iterable.Item[I]]
```

Returns the first `count` items, in order, or every item when there are fewer.
It stops after the last item it returns, so it terminates on an unbounded
`Iterable`. With a `count` of 0 it returns `[]` without advancing the cursor.

```el
Enum.take([1, 2, 3], 2)   # [1, 2]
```

### Enum.drop

```el
Enum.drop[I: Iterable](values: I, count: usize) -> [Iterable.Item[I]]
```

Returns the items after the first `count`, in order. It returns `[]` when
`values` has `count` or fewer items, and every item when `count` is 0.

```el
Enum.drop([1, 2, 3], 2)   # [3]
```

## Notes

- `to_list`, `map`, `filter`, `reject`, `with_index`, `take`, and `drop` always return lists, because v1 has no
  higher-kinded abstraction for reconstructing an arbitrary input container.
- On maps the item type is always `{key, value}`, and order is insertion order.
- Callbacks accept named function values, anonymous functions, and capture
  shorthand such as `&(&1 * &1)`.
- Sorting, zipping, chunking, and similar conveniences are ordinary
  future library growth rather than v1 language surface.
- `Enum` list-producing operations are O(n) and allocate fresh logical values.

## Iteration order

- Lists iterate head to tail; arrays and slices by increasing index.
- `bytes` iterate by increasing byte offset; string views in source order.
- Maps yield `{key, value}` in insertion order.
- All iteration cursors are immutable values.
