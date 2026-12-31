'use client';

import { useState } from 'react';
import { ImagePlus, X, Loader2 } from 'lucide-react';

const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

export function ImageUploader({ imageUrls = [], onChange, disabled = false, label = 'Images (optional)' }) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploading(true);
    setUploadError('');

    try {
      const uploadedUrls = [];

      for (const file of files) {
        if (!file.type.startsWith('image/')) {
          setUploadError(`Skipped "${file.name}": only image files are allowed.`);
          continue;
        }

        if (file.size > 5 * 1024 * 1024) {
          setUploadError(`Skipped "${file.name}": max size is 5 MB.`);
          continue;
        }

        const formData = new FormData();
        formData.append('image', file);

        const res = await fetch(`${API_BASE_URL}/api/upload/image`, {
          method: 'POST',
          credentials: 'include',
          body: formData,
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok || !payload?.data?.url) {
          throw new Error(payload?.message || `Failed to upload ${file.name}`);
        }

        uploadedUrls.push(payload.data.url);
      }

      if (uploadedUrls.length > 0) {
        onChange([...(imageUrls || []), ...uploadedUrls]);
      }
    } catch (err) {
      setUploadError(err.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = (indexToRemove) => {
    onChange((imageUrls || []).filter((_, i) => i !== indexToRemove));
  };

  return (
    <div>
      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#374151', marginBottom: '0.4rem' }}>
        {label}
      </label>

      {!disabled && (
        <label
          style={{
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.5rem 0.9rem',
            borderRadius: '0.5rem',
            border: '1px dashed #9ca3af',
            background: '#f9fafb',
            color: '#374151',
            fontSize: '0.85rem',
            fontWeight: 500,
            cursor: uploading ? 'not-allowed' : 'pointer',
            opacity: uploading ? 0.7 : 1,
          }}
        >
          {uploading ? <Loader2 size={16} /> : <ImagePlus size={16} color="var(--action)" />}
          <span>{uploading ? 'Uploading…' : 'Upload images'}</span>
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={uploading}
            onChange={handleFiles}
            style={{ position: 'absolute', width: '1px', height: '1px', padding: 0, border: 0, opacity: 0 }}
          />
        </label>
      )}

      {uploadError && (
        <p style={{ color: '#b91c1c', fontSize: '0.8rem', marginTop: '0.4rem' }}>{uploadError}</p>
      )}

      {imageUrls && imageUrls.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.75rem' }}>
          {imageUrls.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              style={{
                position: 'relative',
                border: '1px solid #d1d5db',
                borderRadius: '0.5rem',
                overflow: 'hidden',
                background: '#fff',
                width: '140px',
                height: '100px',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={`Question figure ${idx + 1}`}
                style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '0.2rem' }}
              />
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  aria-label={`Remove image ${idx + 1}`}
                  style={{
                    position: 'absolute',
                    top: '4px',
                    right: '4px',
                    width: '22px',
                    height: '22px',
                    borderRadius: '999px',
                    border: 'none',
                    background: 'rgba(17,24,39,0.75)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
