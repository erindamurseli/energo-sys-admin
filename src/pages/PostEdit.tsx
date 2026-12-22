import { postSchema, type ArticleBlock, type PostInput } from '../../shared/schemas.ts';
import { BlockEditor } from '../components/BlockEditor.tsx';
import { EditLayout } from '../components/EditLayout.tsx';
import { EditLoader, type EditOptions } from '../components/EditLoader.tsx';
import { CheckField, SelectField, TextField } from '../components/fields.tsx';
import { PhotoField } from '../components/MediaPicker.tsx';
import { SeoFields } from '../components/SeoFields.tsx';
import { TagSelector } from '../components/TagSelector.tsx';
import { Panel } from '../components/ui.tsx';
import { sq } from '../i18n/sq.ts';
import type { SavedPost } from '../lib/types.ts';
import { useEditor } from '../lib/useEditor.ts';

const empty: PostInput = {
  slug: '', status: 'draft', title: '', categoryId: null, serviceSlug: null, summary: '', description: '', isExample: false,
  publishedOn: null, author: null, coverId: null, body: [{ type: 'paragraph', text: '' }], tagIds: [], seoTitle: null, seoDescription: null,
};

function cleanBlock(block: ArticleBlock): ArticleBlock[] {
  if (block.type === 'photos') return block.photos.length ? [block] : [];
  if (block.type === 'list') {
    const items = block.items.filter((item) => item.trim());
    return items.length ? [{ ...block, items }] : [];
  }
  return block.text.trim() ? [block] : [];
}
const clean = (post: PostInput): PostInput => ({ ...post, body: post.body.flatMap(cleanBlock) });

function Form({ saved, options }: { saved: SavedPost | undefined; options: EditOptions }) {
  const editor = useEditor<PostInput>({ kind: 'posts', schema: postSchema, empty, saved, clean });
  const { draft, change } = editor;
  return (
    <EditLayout
      kind="posts"
      editor={editor}
      main={
        <>
          <Panel title="Përmbajtja">
            <BlockEditor name="body" blocks={draft.body} onChange={(body) => change({ body })} />
          </Panel>
          <Panel title="Përshkrimet">
            <div className="space-y-5 p-5">
              <TextField name="summary" label="Përmbledhja në kartelë" value={draft.summary} max={200} onChange={(summary) => change({ summary })} hint="Një rresht, shfaqet në listën e artikujve." />
              <TextField name="description" label="Përshkrimi në fillim të artikullit" multiline rows={2} max={300} value={draft.description} onChange={(description) => change({ description })} hint="Një ose dy fjali, më mirë 120–155 shkronja." />
            </div>
          </Panel>
          <SeoFields title={draft.seoTitle} description={draft.seoDescription} defaults={{ title: draft.title, description: draft.description }} onChange={change} />
        </>
      }
      side={
        <>
          <Panel title="Fotoja kryesore">
            <div className="p-5">
              <PhotoField name="coverId" label="Fotoja kryesore" hideLabel value={draft.coverId} onChange={(coverId) => change({ coverId })} />
            </div>
          </Panel>
          <Panel title="Kategoria dhe etiketat">
            <div className="space-y-4 p-5">
              <SelectField name="categoryId" label="Kategoria" placeholder="Zgjidhni kategorinë" value={String(draft.categoryId ?? '')} onChange={(value) => change({ categoryId: value ? Number(value) : null })} options={options.categories.map(({ id, name }) => ({ value: String(id), label: name }))} />
              <SelectField name="serviceSlug" label="Shërbimi" placeholder="Zgjidhni shërbimin" value={draft.serviceSlug ?? ''} onChange={(value) => change({ serviceSlug: value || null })} options={options.services.map(({ slug, title }) => ({ value: slug, label: title }))} />
              <TagSelector selected={draft.tagIds} onChange={(tagIds) => change({ tagIds })} />
            </div>
          </Panel>
          <Panel title="Data dhe autori">
            <div className="space-y-4 p-5">
              <TextField name="publishedOn" type="date" label="Data e publikimit" value={draft.publishedOn} onChange={(date) => change({ publishedOn: date || null })} hint={`Bosh: “${sq.toConfirm}”.`} />
              <TextField name="author" label="Autori" placeholder={sq.toConfirm} value={draft.author} onChange={(author) => change({ author: author || null })} />
              <CheckField label="Artikull shembull" hint="Shfaq njoftimin se teksti nuk është miratuar." checked={draft.isExample} onChange={(isExample) => change({ isExample })} />
            </div>
          </Panel>
        </>
      }
    />
  );
}

export function PostEdit() {
  return <EditLoader<PostInput> kind="posts">{(saved, options) => <Form saved={saved} options={options} />}</EditLoader>;
}
