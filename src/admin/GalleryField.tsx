import { useRef, useState } from 'react';
import { api, ApiError } from '../api/client';

const MAX_MB = 5;
const MAX_IMAGES = 50;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

interface Props {
  id: string;
  value: string[];
  onChange: (urls: string[]) => void;
  invalid?: boolean;
}

/** An ordered list of images. The first one is the cover. */
export default function GalleryField({ id, value, onChange, invalid }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [link, setLink] = useState('');

  const upload = async (files: File[]) => {
    const problems: string[] = [];
    const room = MAX_IMAGES - value.length;
    if (files.length > room) problems.push(`Only ${room} more image${room === 1 ? '' : 's'} can be added (${MAX_IMAGES} at most).`);
    const ok = files.slice(0, Math.max(0, room)).filter((f) => {
      if (!TYPES.includes(f.type)) return problems.push(`${f.name}: choose a JPG, PNG, WebP or GIF image.`), false;
      if (f.size > MAX_MB * 1024 * 1024) return problems.push(`${f.name} is ${(f.size / 1048576).toFixed(1)} MB; the limit is ${MAX_MB} MB.`), false;
      return true;
    });

    // Upload one at a time so a slow connection or a failure affects only that file.
    let urls = [...value];
    for (let i = 0; i < ok.length; i++) {
      setBusy(`Uploading ${i + 1} of ${ok.length}…`);
      const fd = new FormData();
      fd.append('file', ok[i]);
      try {
        const res = await api<{ url: string }>('POST', 'upload', fd);
        urls = [...urls, res.url];
        onChange(urls);
      } catch (e) {
        problems.push(`${ok[i].name}: ${e instanceof ApiError ? e.message : 'the upload failed.'}`);
      }
    }
    setBusy('');
    setErrors(problems);
    if (input.current) input.current.value = '';
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return;
    const next = [...value];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onChange(next);
  };

  const addLink = () => {
    const url = link.trim();
    if (!/^https:\/\/\S+$/i.test(url)) return setErrors(['Image links must start with https://']);
    if (value.includes(url)) return setErrors(['That image is already in the list.']);
    if (value.length >= MAX_IMAGES) return setErrors([`A post can have at most ${MAX_IMAGES} images.`]);
    onChange([...value, url]);
    setLink('');
    setErrors([]);
  };

  return (
    <div
      id={id}
      className={`adm-gallery${invalid ? ' adm-invalid' : ''}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const files = Array.from(e.dataTransfer.files);
        if (files.length && !busy) void upload(files);
      }}
    >
      {value.length === 0 ? (
        <div className="adm-gallery-empty">No images yet. Drop photos here or click Add images.</div>
      ) : (
        <div className="adm-gallery-grid">
          {value.map((url, i) => (
            <div className="adm-gallery-item" key={url}>
              <img src={url} alt="" />
              {i === 0 && <span className="adm-gallery-cover">Cover</span>}
              <div className="adm-gallery-tools">
                <button type="button" title="Move earlier" aria-label={`Move image ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                  ←
                </button>
                <button type="button" title="Move later" aria-label={`Move image ${i + 1} later`} disabled={i === value.length - 1} onClick={() => move(i, i + 1)}>
                  →
                </button>
                {i > 0 && (
                  <button type="button" title="Make this the cover" aria-label={`Make image ${i + 1} the cover`} onClick={() => move(i, 0)}>
                    ★
                  </button>
                )}
                <button type="button" title="Remove" aria-label={`Remove image ${i + 1}`} className="danger" onClick={() => onChange(value.filter((_, k) => k !== i))}>
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="adm-image-actions">
        <button type="button" className="adm-btn" disabled={!!busy || value.length >= MAX_IMAGES} onClick={() => input.current?.click()}>
          {busy || 'Add images'}
        </button>
        <span className="adm-hint">
          {value.length} / {MAX_IMAGES}
        </span>
        <input
          ref={input}
          type="file"
          multiple
          accept={TYPES.join(',')}
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length) void upload(files);
          }}
        />
      </div>
      <div className="adm-inline">
        <input
          placeholder="…or paste an https:// image link"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addLink();
            }
          }}
        />
        <button type="button" className="adm-btn" disabled={!link.trim()} onClick={addLink}>
          Add link
        </button>
      </div>
      {errors.map((m) => (
        <p className="adm-field-error" key={m}>
          {m}
        </p>
      ))}
    </div>
  );
}
