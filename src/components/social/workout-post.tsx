import Link from "next/link";

import type { Post } from "@/features/social/queries";
import { formatDuration, relativeTime } from "@/lib/relative-time";
import { toDisplayWeight, type WeightUnit } from "@/lib/units";

import { Avatar } from "./avatar";
import { LikeButton } from "./like-button";

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

/**
 * A finished workout as a feed post: who, when, the headline stats, and each
 * exercise's best set. Summary only, by design (docs/adr/0003). Each post is
 * its own bordered card so consecutive posts are easy to tell apart.
 */
export function WorkoutPost({ post, unit }: { post: Post; unit: WeightUnit }) {
  const volume = toDisplayWeight(post.volume_kg, unit) ?? 0;
  const stats = [
    { label: "Duration", value: formatDuration(post.started_at, post.ended_at) },
    { label: "Volume", value: `${number.format(Math.round(volume))} ${unit}` },
    { label: "Sets", value: String(post.set_count) },
  ];

  return (
    <article className="mx-4 mb-3 rounded-2xl border bg-card p-4">
      <header className="flex items-center gap-3">
        <Link href={`/u/${post.username}`} className="flex min-w-0 items-center gap-3">
          <Avatar name={post.username} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{post.username}</span>
            <span className="block text-xs text-muted-foreground">
              <time dateTime={post.ended_at}>{relativeTime(post.ended_at)}</time>
            </span>
          </span>
        </Link>
      </header>

      <h3 className="mt-3 text-lg font-bold tracking-tight">{post.name}</h3>

      <dl className="mt-2 flex gap-6">
        {stats.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <ul className="mt-3 divide-y border-y">
        {post.exercises.map((exercise, i) => {
          const weight = toDisplayWeight(exercise.best_weight_kg, unit);
          const best =
            weight !== null && weight > 0
              ? `${number.format(weight)} ${unit} × ${exercise.best_reps ?? 0}`
              : `${exercise.best_reps ?? 0} reps`;
          return (
            <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="min-w-0 truncate">
                <span className="font-medium">{exercise.name}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {exercise.sets} {exercise.sets === 1 ? "set" : "sets"}
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{best}</span>
            </li>
          );
        })}
      </ul>

      <footer className="mt-2">
        <LikeButton workoutId={post.workout_id} liked={post.liked_by_me} count={post.like_count} />
      </footer>
    </article>
  );
}
