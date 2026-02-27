import type { Comment } from "@prisma/client";

type CommentWithAuthor = Comment & {
  author: { name: string | null; email: string };
};

export function CommentsList({ comments }: { comments: CommentWithAuthor[] }) {
  if (comments.length === 0) {
    return <p className="text-sm text-muted-foreground">No comments yet.</p>;
  }
  return (
    <ul className="space-y-3">
      {comments.map((c) => (
        <li key={c.id} className="rounded-lg border bg-muted/30 p-3">
          <p className="text-sm font-medium text-muted-foreground">
            {c.author.name ?? c.author.email} •{" "}
            {new Date(c.createdAt).toLocaleString()}
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm">{c.body}</p>
        </li>
      ))}
    </ul>
  );
}
