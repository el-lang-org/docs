# List

Linked lists are immutable and homogeneous. Their type is `[A]`:

```el
numbers: [i64] = [1, 2, 3]
words: [string] = ["one", "two", "three"]
```

## Functions

### List.reverse

```el
List.reverse[T](list: [T]) -> [T]
```

Returns the elements in reverse order. It is O(n) and allocates a fresh logical
value:

```el
reversed = List.reverse([1, 2, 3])   # [3, 2, 1]
```

### List.update_at

```el
List.update_at[T](list: [T], index: usize, function: (T) -> T) -> [T]
```

Returns a copy of `list` with the item at zero-based `index` replaced by
`function(item)`. It calls `function` once, and only when `index` is in range.
It returns `list` unchanged when `index` is out of range. It is O(n).

```el
List.update_at([1, 2, 3], 1, fn n -> n * 10 end)   # [1, 20, 3]
```

### List.delete_at

```el
List.delete_at[T](list: [T], index: usize) -> [T]
```

Returns a copy of `list` without the item at zero-based `index`, or `list`
unchanged when `index` is out of range. It is O(n).

```el
List.delete_at([1, 2, 3], 0)   # [2, 3]
```

## Notes

List patterns support the empty list and head/tail decomposition (`[]`,
`[value | rest]`). Lists do not support index syntax. `++` concatenates through
the `Concat` protocol; for linked lists concatenation copies the left spine, so
repeated `++` in a loop can be quadratic. There is no `List.new`: an empty list
is written `[]` with an expected type when necessary.
