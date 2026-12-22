import { Button } from './ui.tsx';

export function ConflictNotice() {
  return (
    <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-md border border-danger bg-white px-5 py-4">
      <p className="max-w-2xl">
        <strong>Dikush tjetër e ka ruajtur ndërkohë.</strong> Kopjoni tekstin që doni të mbani, pastaj hapni versionin e fundit.
      </p>
      <Button onClick={() => location.reload()}>Hap versionin e fundit</Button>
    </div>
  );
}
