# Runtime

`Runtime` reports what the running program is doing: garbage collections,
actors, mailboxes, scheduler workers, and [Http](/std/http) requests. It also
counts the allocations of a single actor.

## Metrics

Every count and duration grows from the start of the program, so take two
snapshots and subtract. The actor and mailbox fields marked as gauges hold the
value at the moment of the sample. `workers` is the current number and
`gc_pause_max_ns` the maximum so far, so read those directly. No field holds a message, an address, or a
request's contents.

```el
struct Metrics do
	gc_collections: u64
	gc_pause_total_ns: u64
	gc_pause_max_ns: u64
	actors_live: u64
	actors_runnable: u64
	mailbox_messages: u64
	mailbox_deepest: u64
	supervisor_restarts: u64
	http_requests: u64
	http_server_errors: u64
	http_handler_failures: u64
	http_overload_refusals: u64
	workers: u64
	worker_busy_ns: u64
	cpu_time_ns: u64
	http_handler_deadlines: u64
end
```

| Field | Meaning |
| --- | --- |
| `gc_collections` | Completed garbage collections. |
| `gc_pause_total_ns`, `gc_pause_max_ns` | Nanoseconds during which the collector had every actor stopped: the sum, and the longest single pause. Later sweeping runs beside the program and is not counted. |
| `actors_live` | Gauge: actors that were spawned and have not ended, `main` included. |
| `actors_runnable` | Gauge: actors that are ready to run and wait for a worker. |
| `mailbox_messages`, `mailbox_deepest` | Gauges: ordinary messages queued in all mailboxes, and the most in any one. Monitor notifications, trapped exits, and call replies are not counted. |
| `supervisor_restarts` | Children restarted by any [Supervisor](/std/supervisor). |
| `http_requests` | Requests that `Http.serve_one`, `Http.serve`, or the concurrent servers passed to a handler. |
| `http_server_errors` | Responses with a status from 500 to 599 that those servers encoded, whatever the cause. |
| `http_handler_failures` | Requests to a concurrent server whose handler failed and that got a 500. |
| `http_overload_refusals` | Connections that a concurrent server refused at its connection limit. |
| `http_handler_deadlines` | Handlers that a concurrent server killed at their deadline. |
| `workers` | Scheduler worker threads: one per core, or `EL_WORKERS`, from the first spawn on. |
| `worker_busy_ns` | Nanoseconds that workers spent running actors, summed over workers. A blocking call on a worker counts as busy. |
| `cpu_time_ns` | CPU time of the whole process, user and system, over all threads. |

Deep mailboxes with few runnable actors point at a slow consumer, many runnable
actors at too few workers, and long or frequent pauses at the collector.
`actors_runnable`, `workers`, and `worker_busy_ns` are always 0 when each actor
has its own operating system thread (`EL_SCHEDULER=threads`).

## Functions

### Runtime.metrics

```el
Runtime.metrics() -> Runtime.Metrics
```

Returns a snapshot of the counters. The fields are read one after another, so a
snapshot taken while actors run can be off by the events that happened during
it. A sample takes time in proportion to the number of live actors and never
waits for one. Any actor can call it.

```el
before = Runtime.metrics()
IO.println("some work")
after_work = Runtime.metrics()
IO.println("collections: #{after_work.gc_collections - before.gc_collections}")
IO.println("live actors: #{after_work.actors_live}")
```

### Runtime.allocations

```el
Runtime.allocations() -> u64
```

Returns how many allocations the calling actor has made in the
garbage-collected heap since it started. The count only grows, so take it before
and after a piece of code and subtract. The call allocates nothing.

```el
before = Runtime.allocations()
parts = String.split("a,b,c", ",")
made = Runtime.allocations() - before
IO.println("#{Enum.count(parts)} parts, #{made} allocations")
```

One heap object is one allocation, whatever its size. The count covers what the
actor's own code asks for: strings and bytes, list cells, map nodes, a struct
with more than eight fields, closures that capture something, buffer growth, JSON
values, and the records behind a spawn, a sent message, a monitor, and a call.
Native memory outside the heap, collections, and other actors' allocations never
change it.

The same code gives the same count on each run, with two exceptions. An update
of a map with two or more entries can make a few more or fewer. When two actors
append to the same `Buffer` value at the same time, one of them copies it.

[Assert.allocations_at_most](/std/assert#assert-allocations-at-most) puts a limit
on a function in a test.
