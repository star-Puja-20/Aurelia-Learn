import { FileText } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default function AdminAuditLogsPage() {
  return <div className="p-6 lg:p-8 max-w-6xl mx-auto">
    <div className="flex items-center gap-3 mb-2"><FileText className="h-6 w-6 text-sky-500" /><h1 className="font-display text-3xl text-navy-800">Audit logs</h1></div>
    <p className="text-gray-500 text-sm">Audit events will appear here once the audit log store is enabled.</p>
  </div>
}
