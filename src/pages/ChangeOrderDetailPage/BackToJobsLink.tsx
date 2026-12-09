import type { MouseEvent } from 'react';
import ArrowBack from '@mui/icons-material/ArrowBack';
import Link from '@mui/material/Link';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router';
import { en } from '@/i18n/en';

/**
 * A real `<a href="/">`, so "open in new tab" works. When the detail was reached inside the app,
 * a plain click goes back in history instead, which restores the list's `?q=` and `?job=`.
 */
export function BackToJobsLink() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // React Router gives the first location of the session the key "default": opened directly
    // (new tab or pasted link) there is nothing of ours to go back to.
    if (location.key === 'default') return;
    // Modified clicks (new tab or window) keep the browser's default behavior.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    void navigate(-1);
  };

  return (
    <Link
      component={RouterLink}
      to="/"
      variant="body2"
      onClick={handleClick}
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
    >
      <ArrowBack fontSize="small" />
      {en.detail.backToJobs}
    </Link>
  );
}
