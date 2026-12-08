'use client';
import { Fragment, useState } from 'react';
import { useSelector } from 'react-redux';
import { Badge, Banner, Button, Icon, SectionCard } from '../ds.js';
import { ACCESS_LABELS, useGetAdminAccessQuery } from '../store/features/roles/adminAccess.js';
import { getApiErrorMessage } from '../store/api/getApiErrorMessage.js';
import { DriverTableLoading } from './DriversLoading.jsx';
import './AdminAccessLevels.css';

const cap = (value) => value.charAt(0).toUpperCase() + value.slice(1);
/** Plain wording for a blocked route: PATCH /admin/maintenance/:id → "Edit maintenance", POST …/:id/flag → "Flag maintenance". */
function describe({ method, path }) {
  const segments = path.replace(/^\/admin\//, '').split('/').filter(Boolean);
  const param = (segment) => segment.startsWith(':') || segment.startsWith('{');
  const words = segments.filter((segment) => !param(segment)).map((segment) => segment.replace(/-/g, ' '));
  const subject = (list) => list.join(' › ') || 'this module';
  if (method === 'GET') return 'View ' + subject(words);
  if (method === 'DELETE') return 'Delete ' + subject(words);
  if (method === 'PATCH' || method === 'PUT') return 'Edit ' + subject(words);
  if (!segments.length || param(segments.at(-1)) || words.length === 1) return 'Create ' + subject(words);
  const last = words.at(-1), rest = subject(words.slice(0, -1));
  if (['documents', 'notes', 'messages', 'replies', 'tags'].includes(last)) return `Add ${last} to ${rest}`;
  return cap(last) + ' ' + rest;
}

/** Read-only matrix: what each Trukkas admin level can see and do in every console module. */
export function AdminAccessLevels() {
  const role = useSelector((state) => state.auth.admin?.role);
  const query = useGetAdminAccessQuery();
  const [open, setOpen] = useState(null);
  const access = query.error ? null : query.currentData;

  return (
    <SectionCard
      title="Admin Access Levels"
      icon="shield-check"
      description="Every Trukkas admin account has one of these levels. They are set by the backend and can't be edited here; change someone's level from User Management."
      pad="none"
    >
      {query.isFetching && !access ? <DriverTableLoading columns={4} label="Loading access levels" />
        : query.error ? <div className="aal-pad"><Banner tone="danger" title="Unable to load access levels" action={<Button variant="outline" onClick={query.refetch}>Retry</Button>}>{getApiErrorMessage(query.error)}</Banner></div>
        : (
          <div className="aal-scroll">
            <table className="aal-table">
              <thead>
                <tr>
                  <th>Module</th>
                  {access.levels.map((level) => (
                    <th key={level.code} className={level.code === role ? 'is-you' : undefined}>
                      {level.label}{level.code === role && <span className="aal-you">You</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {access.areas.map((area) => {
                  const expanded = open === area.key;
                  const limited = access.levels.some((level) => area.byLevel[level.code].level !== 'full');
                  return (
                    <Fragment key={area.key}>
                      <tr className={expanded ? 'is-open' : undefined}>
                        <td>
                          <button type="button" className="aal-module" disabled={!limited} aria-expanded={limited ? expanded : undefined} onClick={() => setOpen(expanded ? null : area.key)}>
                            <Icon name={limited ? (expanded ? 'chevron-down' : 'chevron-right') : 'dot'} size={14} color="var(--tk-ink-300)" />
                            <span className="aal-module-icon"><Icon name={area.icon} size={15} /></span>
                            <strong>{area.label}</strong>
                          </button>
                        </td>
                        {access.levels.map((level) => {
                          const cell = area.byLevel[level.code];
                          const tag = ACCESS_LABELS[cell.level];
                          return (
                            <td key={level.code} className={level.code === role ? 'is-you' : undefined}>
                              <span className="aal-cell">
                                <Badge tone={tag?.tone}>{tag?.label ?? '—'}</Badge>
                                {cell.level === 'most' && <span className="tk-meta">{cell.allowed} of {cell.total} actions</span>}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                      {expanded && (
                        <tr className="aal-detail">
                          <td />
                          {access.levels.map((level) => {
                            const cell = area.byLevel[level.code];
                            return (
                              <td key={level.code} className={level.code === role ? 'is-you' : undefined}>
                                {!cell.blocked.length ? <span className="tk-meta">Can do everything here.</span> : (
                                  <span className="aal-blocked">
                                    <span className="aal-cant">Can't</span>
                                    {cell.blocked.map((route) => (
                                      <span key={route.method + route.path} className="aal-route" title={`${route.method} ${route.path}`}>
                                        {describe(route)}
                                      </span>
                                    ))}
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
    </SectionCard>
  );
}
