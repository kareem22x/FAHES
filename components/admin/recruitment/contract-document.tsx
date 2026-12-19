import { CheckCircle2 } from 'lucide-react'
import {
  contractStatusLabels,
  contractTermText,
  contractTypeLabels,
  feeSummary,
} from '@/lib/admin/recruitment-rules'
import { formatArabicDate } from '@/lib/inspection-status'
import type { ContractRecord } from '@/lib/admin/recruitment'

/**
 * The printable contract body.
 *
 * Pure presentation (no hooks, no data access) so the same markup is used for
 * the on-screen preview and for printing/PDF. `@media print` in
 * `admin-theme.css` hides the console chrome and shows only `.contract-doc`.
 */
export function ContractDocument({ contract }: { contract: ContractRecord }) {
  const signedDate = contract.signedAt ? formatArabicDate(contract.signedAt, { dateStyle: 'long' }) : null

  return (
    <article className="contract-doc" dir="rtl">
      <header className="contract-doc-head">
        <div className="contract-doc-brand">
          <span className="contract-doc-mark" aria-hidden="true">فاحص</span>
          <div>
            <strong>منصة فاحص</strong>
            <small>فحص السيارات المستعملة · المملكة العربية السعودية</small>
          </div>
        </div>
        <div className="contract-doc-meta">
          <span className="contract-doc-number" dir="ltr">{contract.contractNumber}</span>
          <small>رقم العقد</small>
        </div>
      </header>

      <div className="contract-doc-title">
        <h1>{contractTypeLabels[contract.contractType]}</h1>
        <p>
          أُبرم هذا العقد بين الطرفين المذكورين أدناه وفق الأحكام والبنود الواردة فيه، ويُعد توقيع
          الطرفين عليه إقرارًا بالاطلاع والموافقة.
        </p>
      </div>

      <section className="contract-doc-parties">
        <div>
          <h2>الطرف الأول (المنصة)</h2>
          <dl>
            <div><dt>الاسم</dt><dd>منصة فاحص — إدارة المنصة</dd></div>
            <div><dt>الصفة</dt><dd>ممثل المنصة المخوّل</dd></div>
            <div><dt>المدينة</dt><dd>المنطقة الشرقية، المملكة العربية السعودية</dd></div>
          </dl>
        </div>
        <div>
          <h2>الطرف الثاني (الفاحص)</h2>
          <dl>
            <div><dt>الاسم</dt><dd>{contract.inspectorName}</dd></div>
            {contract.nationalId && <div><dt>الهوية</dt><dd dir="ltr">{contract.nationalId}</dd></div>}
            {contract.phone && <div><dt>الجوال</dt><dd dir="ltr">{contract.phone}</dd></div>}
            {contract.email && <div><dt>البريد</dt><dd dir="ltr">{contract.email}</dd></div>}
            {contract.city && <div><dt>المدينة</dt><dd>{contract.city}</dd></div>}
          </dl>
        </div>
      </section>

      <section className="contract-doc-terms">
        <div>
          <span>نوع العقد</span>
          <strong>{contractTypeLabels[contract.contractType]}</strong>
        </div>
        <div>
          <span>مدة العقد</span>
          <strong>{contractTermText(contract.startDate, contract.endDate)}</strong>
        </div>
        <div>
          <span>الأتعاب</span>
          <strong>{feeSummary(contract.feeModel, contract.feeAmount, contract.feePercent)}</strong>
        </div>
        <div>
          <span>مدن التغطية</span>
          <strong>{contract.cities.length ? contract.cities.join('، ') : contract.city || '—'}</strong>
        </div>
      </section>

      {contract.scope && (
        <section className="contract-doc-scope">
          <h2>نطاق العمل</h2>
          <p>{contract.scope}</p>
        </section>
      )}

      <section className="contract-doc-clauses">
        <h2>البنود</h2>
        <ol>
          {contract.clauses.map((clause, index) => (
            <li key={`${clause.title}-${index}`}>
              <h3>
                <span>{index + 1}</span>
                {clause.title}
              </h3>
              <p>{clause.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="contract-doc-signatures">
        <div>
          <h2>الطرف الأول — منصة فاحص</h2>
          <div className="contract-doc-sign-line">
            <span>الاسم:</span>
            <i />
          </div>
          <div className="contract-doc-sign-line">
            <span>التوقيع:</span>
            <i />
          </div>
          <div className="contract-doc-sign-line">
            <span>التاريخ:</span>
            <i />
          </div>
        </div>
        <div>
          <h2>الطرف الثاني — {contract.inspectorName}</h2>
          <div className="contract-doc-sign-line">
            <span>الاسم:</span>
            {contract.signedByName ? <b>{contract.signedByName}</b> : <i />}
          </div>
          <div className="contract-doc-sign-line">
            <span>التوقيع:</span>
            {signedDate ? (
              <b className="contract-doc-signed">
                <CheckCircle2 size={14} /> موقّع إلكترونيًّا
              </b>
            ) : (
              <i />
            )}
          </div>
          <div className="contract-doc-sign-line">
            <span>التاريخ:</span>
            {signedDate ? <b>{signedDate}</b> : <i />}
          </div>
        </div>
      </section>

      <footer className="contract-doc-foot">
        <span>حالة العقد: {contractStatusLabels[contract.status]}</span>
        <span dir="ltr">{contract.contractNumber}</span>
        <span>منصة فاحص · عقد إلكتروني</span>
      </footer>
    </article>
  )
}
