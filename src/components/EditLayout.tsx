import type { ReactNode } from 'react';
import type { useEditor } from '../lib/useEditor.ts';
import { useSiteAddress } from '../lib/content.ts';
import type { ContentKind } from '../lib/types.ts';
import { ConflictNotice } from './ConflictNotice.tsx';
import { ErrorsContext, TextField } from './fields.tsx';
import { PublishBox, PublishButtons } from './PublishBox.tsx';
import { SaveBar } from './SaveBar.tsx';
import { Panel } from './ui.tsx';

/** Two columns as in WordPress: content on the left, publishing on the right. */
export function EditLayout({ kind, editor, main, side }: {
  kind: ContentKind;
  // Only the parts shared by both kinds are used here.
  editor: Pick<ReturnType<typeof useEditor>, 'draft' | 'stored' | 'errors' | 'isDirty' | 'isSaving' | 'hasConflict' | 'changeTitle' | 'changeSlug' | 'save' | 'trash'>;
  main: ReactNode;
  side: ReactNode;
}) {
  const { draft, stored, errors, isSaving, hasConflict } = editor;
  const siteAddress = useSiteAddress(kind);
  const isPublished = stored?.status === 'published';
  return (
    <ErrorsContext value={errors}>
      {hasConflict && <ConflictNotice />}
      <div
        inert={isSaving}
        onKeyDown={(event) => {
          if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
          event.preventDefault();
          void editor.save(draft.status);
        }}
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]"
      >
        <div className="space-y-6">
          <Panel>
            <div className="space-y-5 p-5">
              <TextField name="title" label="Titulli" value={draft.title} max={120} onChange={editor.changeTitle} className="[&_input]:min-h-12 [&_input]:font-heading [&_input]:text-xl [&_input]:font-bold" />
              <TextField
                name="slug"
                label="Adresa (slug)"
                value={draft.slug}
                disabled={isPublished}
                onChange={editor.changeSlug}
                hint={isPublished ? 'Nuk ndryshohet sa kohë është e publikuar, që linqet të mos prishen.' : <span className="break-all">{siteAddress(draft.slug || '…')}</span>}
              />
            </div>
          </Panel>
          {main}
        </div>
        <div className="space-y-6 max-lg:order-last">
          <PublishBox
            status={stored?.status ?? 'draft'}
            savedAt={stored?.updatedAt}
            isDirty={editor.isDirty}
            isSaving={isSaving}
            viewUrl={isPublished ? siteAddress(stored!.slug) : null}
            onSave={editor.save}
            onTrash={stored ? editor.trash : null}
          />
          {side}
        </div>
      </div>
      <SaveBar isDirty={editor.isDirty}>
        <PublishButtons isPublished={isPublished} isSaving={isSaving} onSave={editor.save} />
      </SaveBar>
    </ErrorsContext>
  );
}
