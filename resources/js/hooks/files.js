import { useEffect, useState } from 'react';
import { api } from '../api/client';

/** ទាញរូបភាពដោយប្រើ token (មិនអាចប្រើ <img src> ផ្ទាល់បាន) */
export function useBlobUrl(fileId) {
    const [url, setUrl] = useState(null);

    useEffect(() => {
        if (!fileId) { setUrl(null); return undefined; }
        let cancelled = false;
        let objectUrl;

        api.get(`/files/${fileId}`, { responseType: 'blob' })
            .then((r) => {
                if (cancelled) return;
                objectUrl = URL.createObjectURL(r.data);
                setUrl(objectUrl);
            })
            .catch(() => setUrl(null));

        return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
    }, [fileId]);

    return url;
}

export async function downloadFile(file) {
    const r = await api.get(`/files/${file.id}`, { responseType: 'blob' });
    const url = URL.createObjectURL(r.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.original_name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

export async function downloadFrom(url, filename) {
    const r = await api.get(url, { responseType: 'blob' });
    const objectUrl = URL.createObjectURL(r.data);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
}

export async function openFile(id) {
    const w = window.open('about:blank', '_blank'); // បើកមុន ដើម្បីកុំឱ្យ browser ទប់ស្កាត់ popup
    try {
        const r = await api.get(`/files/${id}`, { responseType: 'blob' });
        const url = URL.createObjectURL(r.data);
        if (w) w.location.href = url;
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
        w?.close();
        throw e;
    }
}