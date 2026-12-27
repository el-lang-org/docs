# Show

`Show` is a core protocol with static dispatch. See [Protocols](/getting-started/protocols)
for declarations and implementation rules.

## Functions

### Show.show

```el
Show.show[T: Show](value: T) -> string
```

Returns the diagnostic string representation of `value` through its
statically selected `Show` implementation. A top-level string is unchanged;
strings inside structural values are quoted, without escaping. A structural union implements
`Show` when every member does, and displays its current member, so a `string`
member is quoted. A derived implementation writes a struct as
`%Name{field: value}`. Floats, `bytes`, and `bits` do not implement `Show`. The
output is not stable serialization.

`Show.show` is an ordinary function value, so you can pass it where a function is
expected.

```el
text = Show.show(["ready", "waiting"]) # "[\"ready\", \"waiting\"]"
labels = Enum.map([1, 2, 3], Show.show) # ["1", "2", "3"]
```
