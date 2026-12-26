import { useEffect } from 'react';

export function useDocumentTitle(title, description) {
  useEffect(() => {
    document.title = title
      ? `${title} | Nandini Opticals Sircilla`
      : 'Nandini Opticals | 25+ Years of Trusted Eye Care in Sircilla';
    if (description) {
      const meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute('content', description);
    }
  }, [title, description]);
}
