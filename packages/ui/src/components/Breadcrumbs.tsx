import React from 'react';
import { cn } from '../utils/cn';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps extends React.HTMLAttributes<HTMLElement> {
  items: BreadcrumbItem[];
  separator?: React.ReactNode;
  onNavigate?: (href: string) => void;
}

export function Breadcrumbs({
  items,
  onNavigate,
  separator = (
    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mx-1.5 text-gray-400 shrink-0"><path d="m9 18 6-6-6-6"/></svg>
  ),
  className,
  ...props
}: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className={cn('hidden md:flex items-center text-xs', className)} {...props}>
      <ol className="flex items-center space-x-1 min-w-0">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li key={index} className="flex items-center min-w-0">
              {item.href && !isLast ? (
                <a
                  href={item.href}
                  onClick={(e) => {
                    if (onNavigate && item.href) {
                      e.preventDefault();
                      onNavigate(item.href);
                    }
                  }}
                  className="font-medium text-text-secondary hover:text-primary transition-colors truncate"
                >
                  {item.label}
                </a>
              ) : (
                <span className={cn('font-semibold truncate', isLast ? 'text-text-primary dark:text-text-darkPrimary pointer-events-none' : 'text-text-secondary')}>
                  {item.label}
                </span>
              )}
              {!isLast && separator}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
