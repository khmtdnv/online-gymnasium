import { createContext, useContext, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { useFeatures } from '../lib/api/context';

function useFamilySelection() {
  const { billing } = useFeatures();
  const [params, setParams] = useSearchParams();
  const students = useQuery({
    queryKey: ['billing-students'],
    queryFn: ({ signal }) => billing.students(signal),
  });
  const requested = params.get('student_id');
  // Never send a URL-provided ID to a child-scoped API before membership is known.
  const child = students.data?.find((row) => row.id === requested) ?? students.data?.[0];
  const selectChild = (id: string) => {
    if (!students.data?.some((row) => row.id === id)) return;
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set('student_id', id);
        return next;
      },
      { preventScrollReset: true },
    );
  };
  return { students, child, selectChild };
}

const FamilyContext = createContext<ReturnType<typeof useFamilySelection> | null>(null);

export function ParentFamily({ children }: { children: ReactNode }) {
  const family = useFamilySelection();
  return <FamilyContext.Provider value={family}>{children}</FamilyContext.Provider>;
}

export function useParentFamily() {
  return useContext(FamilyContext);
}

export function familyPath(path: string, childId?: string) {
  if (!childId) return path;
  const [pathname, query] = path.split('?');
  const params = new URLSearchParams(query);
  params.set('student_id', childId);
  return `${pathname}?${params}`;
}
