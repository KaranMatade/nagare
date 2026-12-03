import {
  Workspace,
  type WorkspaceProps,
} from '@/components/operations/workspace'
export const dynamic = 'force-dynamic'
export default function Page(props: WorkspaceProps) {
  return <Workspace base="/admin" {...props} />
}
