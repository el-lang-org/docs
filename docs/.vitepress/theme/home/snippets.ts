import { CHECK } from './features'

/**
 * The code on the home page. A line that starts with `!` is the compiler's or
 * the runtime's own message about the line above it, `$` is a command and `>`
 * is what it prints. Everything else is el.
 *
 * The graphs in home.json come from `area`, `quarter` and `largest`.
 */
export const snippets = {
  hero: `"Tea, cake, soup"
|> String.downcase()
|> String.split(", ")
|> Enum.map(price)
|> IO.println()
> [{:ok, 3}, {:ok, 5}, {:error, "no soup"}]

@type Price = {:ok, i64} | {:error, string}

fn price(item: string) -> Price do
	match item do
		"tea" -> {:ok, 3}
		"cake" -> {:ok, 5}
		other -> {:error, "no #{other}"}
	end
end`,

  immutable: `n = 0
n := n + 1
! error[E2104]: cannot assign to immutable local \`n\`

@type Inbox = Mailbox.Mailbox[i64]

fn sum(inbox: Inbox, total: i64) -> unit do
	sum(inbox, total + Mailbox.receive(inbox))
end`,

  match: `fn area(shape: Shape) -> i64 do
	match shape do
		{:circle, r} -> 3 * r * r
		{:rect, w, h} -> w * h
		:point -> 0
	end
end`,

  matchMissing: `fn area(shape: Shape) -> i64 do
	match shape do
! error[E2126]: non-exhaustive match
		{:circle, r} -> 3 * r * r
		{:rect, w, h} -> w * h
	end
end`,

  memory: `fn header() -> Slice[u8] do
	bytes = #[u8(69), u8(76), u8(1)]
	Slice.from_array(bytes)
end

bytes = header()
bytes[0] # 69
bytes[3]
! EL runtime failure: index_out_of_bounds`,

  actors: `fn sum(inbox: Mailbox.Mailbox[u8]) -> unit do
	mut total = u8(0)
	while true do
		total := total + Mailbox.receive(inbox)
		IO.println(total)
	end
end

child = Supervisor.child(name, sum)
Supervisor.start([child], 3, 5000)
Actor.send_named(name, 200)
> 200
Actor.send_named(name, 100)
! EL runtime failure: integer_overflow
Actor.send_named(name, 100) # restarted
> 100`,

  errors: `@type Half = {:ok, i64} | {:error, string}

fn half(n: i64) -> Half do
	if n % 2 == 0 do
		{:ok, n / 2}
	else
		{:error, "odd"}
	end
end

fn quarter(n: i64) -> Half do
	{:ok, half(half(n)?)?}
end`,

  arithmetic: `a = u8(200)
b = u8(100)
a + b
! EL runtime failure: integer_overflow

U8.wrapping_add(a, b) # 44`,

  race: `match Task.race([one, two, three]) do
	{:ok, first} -> IO.println(first)
	{:error, reason} -> report(reason)
end`,

  all: `match Task.all([one, two, three]) do
	{:ok, every} -> IO.println("#{every}")
	{:error, reason} -> report(reason)
end`,

  checks: `$ el check # ${CHECK.clean} ms, 7,702 lines of source
$ el check # ${CHECK.repeated} ms, nothing changed`,

  property: `fn test_split_undoes_join() -> Assert.Result do
	Property.check(row, fn xs ->
		text = Enum.join(xs, ",")
		back = String.split(text, ",")
		Assert.that(xs == [] or back == xs, "lost")
	end)
end

$ el test
! failed for [","]: lost (case 11 of 100, seed 0)`,

  types: `fn largest[T: Ord](a: T, b: T) -> T do
	if a > b do
		a
	else
		b
	end
end

largest(3, 8) # 8
largest("ant", "bee") # "bee"
largest(3, "bee")
! error[E2113]: expected \`i64\`, found \`string\``,
}
