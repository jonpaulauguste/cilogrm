import Link from "next/link";

import type { Post } from "@/features/social/queries";
import { formatDuration, relativeTime } from "@/lib/relative-time";
import { toDisplayWeight, type WeightUnit } from "@/lib/units";

import { Avatar } from "./avatar";
import { CommentsButton } from "./comments-button";
import { LikeButton } from "./like-button";
import { PostPhoto } from "./post-photo";

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

/**
 * A finished workout as a feed post: who, when, the headline stats, and each
 * exercise's best set (with a PR badge when it beat everything before it).
 * Summary only, by design (docs/adr/0003). Each post is its own bordered card
 * so consecutive posts are easy to tell apart.
 */
export function WorkoutPost({
  post,
  unit,
  viewerId,
}: {
  post: Post;
  unit: WeightUnit;
  /** The signed-in member: the author gets photo controls on their own posts. */
  viewerId: string;
}) {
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
          <Avatar name={post.username} path={post.avatar_path} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{post.username}</span>
            <span className="block text-xs text-muted-foreground">
              <time dateTime={post.ended_at}>{relativeTime(post.ended_at)}</time>
            </span>
          </span>
        </Link>
      </header>

      <h3 className="mt-3 text-lg font-bold tracking-tight">
        {/* Your own workouts open for review and corrections. */}
        {post.author_id === viewerId ? (
          <Link href={`/workout/${post.workout_id}`} className="hover:underline">
            {post.name}
          </Link>
        ) : (
          post.name
        )}
      </h3>

      <PostPhoto
        workoutId={post.workout_id}
        path={post.photo_path}
        ownerId={post.author_id === viewerId ? viewerId : null}
        alt={`${post.username}'s ${post.name} workout`}
      />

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
              <span className="flex shrink-0 items-center gap-2 font-semibold tabular-nums">
                {exercise.pr && (
                  // Filled ink pill: a record is shown by form, not colour.
                  <abbr
                    title="Personal record"
                    className="rounded-full bg-foreground px-1.5 py-0.5 text-[11px] leading-none font-bold text-background no-underline"
                  >
                    PR
                  </abbr>
                )}
                {best}
              </span>
            </li>
          );
        })}
      </ul>

      <footer className="mt-2 flex items-center gap-2">
        <LikeButton workoutId={post.workout_id} liked={post.liked_by_me} count={post.like_count} />
        <CommentsButton workoutId={post.workout_id} count={post.comment_count} />
      </footer>
    </article>
  );
}
