import { useRef, useState } from 'react';
import { api, ApiError } from '../api/client';

const MAX_MB = 5;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

interface Props {
  id: string;
  value: string;
  onChange: (url: string) => void;
  invalid?: boolean;
}

/** Upload an image (or paste an https:// link) and preview it. */
export default function ImageField({ id, value, onChange, invalid }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const upload = async (file: File) => {
    setError('');
    if (!TYPES.includes(file.type)) return setError('Choose a JPG, PNG, WebP or GIF image.');
    if (file.size > MAX_MB * 1024 * 1024) return setError(`That image is ${(file.size / 1048576).toFixed(1)} MB. The limit is ${MAX_MB} MB.`);
    const fd = new FormData();
    fd.append('file', file);
    setBusy(true);
    try {
      const res = await api<{ url: string }>('POST', 'upload', fd);
      onChange(res.url);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'The upload failed.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div
      className="adm-image"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const f = e.dataTransfer.files[0];
        if (f) void upload(f);
      }}
    >
      <div className="adm-image-preview">
        {value ? <img src={value} alt="" /> : <span>No image yet. Drop one here or click Upload.</span>}
      </div>
      <div className="adm-image-actions">
        <button type="button" className="adm-btn" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}
        </button>
        {value && (
          <button type="button" className="adm-btn ghost" onClick={() => onChange('')}>
            Remove
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept={TYPES.join(',')}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
          }}
        />
      </div>
      <input
        id={id}
        className={invalid ? 'adm-invalid' : undefined}
        placeholder="…or paste an https:// image link"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && <p className="adm-field-error">{error}</p>}
    </div>
  );
}
