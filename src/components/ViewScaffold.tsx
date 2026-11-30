export function ViewScaffold({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-muted">{description}</p>
      <div className="mt-6 rounded-xl border border-dashed border-line bg-card px-6 py-12 text-center">
        <p className="text-sm text-muted">
          This view is scaffolded. Its content arrives in a later build phase.
        </p>
      </div>
    </div>
  );
}
