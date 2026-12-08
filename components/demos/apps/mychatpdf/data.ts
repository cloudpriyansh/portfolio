// MyChatPDF demo sample documents. Every document, company and person here is
// invented. Pages are rendered as HTML (no PDF engine), and each passage has a
// stable id so an answer can cite it and the viewer can highlight it.

export type Block = { id: string; kind: 'title' | 'meta' | 'h' | 'p' | 'sign'; text: string };
export type Page = { blocks: Block[] };
export type DocStatus = 'uploaded' | 'extracting' | 'chunking' | 'embedding' | 'indexing' | 'ready' | 'failed';

/** An answer the sample service can give. `{{page:block}}` marks a citation. */
export type Answer = { id: string; topic: string; keys: string[]; follow?: string; text: string };

export type DocSpec = {
  id: string; name: string; size: string; pages: Page[];
  answers: Answer[];
  /** Subjects the document never mentions: questions about them get the honest fallback. */
  absent: string[];
  insights: Record<'summary' | 'takeaways' | 'actions' | 'attention', string>;
};

const page = (...blocks: [Block['kind'], string, string][]): Page => ({ blocks: blocks.map(([kind, id, text]) => ({ kind, id, text })) });

export const AGREEMENT: DocSpec = {
  id: 'msa', name: 'vendor-services-agreement.pdf', size: '412 KB',
  pages: [
    page(
      ['title', 'p1t', 'Master Services Agreement'],
      ['meta', 'p1m', 'Agreement No. MSA-2026-014 · Effective March 1, 2026'],
      ['p', 'p1', 'This Master Services Agreement (the “Agreement”) is entered into between Harborline Freight Ltd. (“Customer”) and Brightwater Data Services Inc. (“Provider”).'],
      ['h', 'h1', '1. Term and Renewal'],
      ['p', 'term1', '1.1 The Agreement starts on the Effective Date and continues for an initial term of twenty-four (24) months.'],
      ['p', 'term2', '1.2 After the initial term, the Agreement renews automatically for successive twelve (12) month terms unless either party gives written notice of non-renewal at least sixty (60) days before the end of the current term.'],
      ['p', 'term3', '1.3 Each Order Form signed by both parties forms part of this Agreement. If an Order Form conflicts with this Agreement, the Order Form controls for that order only.'],
      ['h', 'h2', '2. Scope'],
      ['p', 'scope1', '2.1 Provider will deliver the managed data platform, onboarding and support services described in each Order Form, using qualified personnel.'],
    ),
    page(
      ['h', 'h3', '3. Services and Service Levels'],
      ['p', 's1', '3.1 Provider will keep the platform available for Customer’s use and maintain the security controls described in Schedule B.'],
      ['p', 's2', '3.2 Provider will make the platform available at least 99.5% of each calendar month, excluding scheduled maintenance announced at least 48 hours in advance.'],
      ['p', 's3', '3.3 Priority 1 incidents will be acknowledged within one (1) hour and worked on continuously until resolved or downgraded.'],
      ['p', 's4', '3.4 If availability falls below the target, Customer receives a service credit of 5% of the monthly fee for each 0.5% below target, up to a maximum of 25% of that month’s fee.'],
      ['p', 's5', '3.5 Service credits are Customer’s sole monetary remedy for availability failures.'],
    ),
    page(
      ['h', 'h4', '4. Fees and Payment'],
      ['p', 'f1', '4.1 Provider will invoice the fees monthly in advance. Invoices are due within thirty (30) days of the invoice date.'],
      ['p', 'f2', '4.2 Undisputed amounts not paid when due accrue interest at 1% per month, or the highest rate allowed by law if lower.'],
      ['p', 'f3', '4.3 If an undisputed invoice remains unpaid forty-five (45) days after Provider’s written reminder, Provider may suspend the Services until payment is received.'],
      ['p', 'f4', '4.4 Provider may increase the fees once per contract year with at least ninety (90) days’ written notice. Any increase is capped at 5%.'],
      ['p', 'f5', '4.5 Customer must raise any invoice dispute in writing within fifteen (15) days of receiving the invoice.'],
    ),
    page(
      ['h', 'h5', '5. Termination'],
      ['p', 't1', '5.1 Either party may terminate this Agreement for convenience by giving the other party ninety (90) days’ written notice.'],
      ['p', 't2', '5.2 Either party may terminate this Agreement if the other party materially breaches it and does not cure the breach within thirty (30) days of written notice describing it.'],
      ['p', 't3', '5.3 Failure to pay undisputed fees within forty-five (45) days of a written reminder is a material breach. In that case Provider may terminate immediately by written notice, without a further cure period.'],
      ['p', 't4', '5.4 Within thirty (30) days after termination, Provider will return Customer Data in a standard, machine-readable format and then securely delete it.'],
      ['p', 't5', '5.5 Sections 4, 6 and 7 survive termination.'],
    ),
    page(
      ['h', 'h6', '6. Confidentiality and Security'],
      ['p', 'c1', '6.1 Each party will protect the other’s Confidential Information with reasonable care. This obligation lasts for three (3) years after termination.'],
      ['p', 'c2', '6.2 Provider will notify Customer of any security incident affecting Customer Data within seventy-two (72) hours of becoming aware of it.'],
      ['h', 'h7', '7. Liability'],
      ['p', 'l1', '7.1 Each party’s total liability under this Agreement is limited to the fees paid or payable in the twelve (12) months before the claim.'],
      ['p', 'l2', '7.2 The cap does not apply to breaches of Section 6, a party’s indemnity obligations, or fraud.'],
      ['h', 'h8', '8. General'],
      ['p', 'g1', '8.1 This Agreement is governed by the laws of the State of Delaware.'],
      ['sign', 'sig', 'Harborline Freight Ltd. · Dana Whitaker, COO        Brightwater Data Services Inc. · Marcus Bell, VP Sales'],
    ),
  ],
  answers: [
    { id: 'termination', topic: 'termination', keys: ['terminat', 'cancel', 'end the', 'notice', 'exit', 'get out'],
      text: 'Either party can end the agreement for convenience with **90 days’ written notice** {{4:t1}}. If the other party materially breaches it, you can terminate once a **30-day cure period** passes without a fix {{4:t2}}. To stop the automatic renewal instead, notice is due **60 days** before the current term ends {{1:term2}}.' },
    { id: 'nonpayment', topic: 'termination', follow: 'termination', keys: ['miss', 'unpaid', 'non-payment', 'nonpayment', 'don’t pay', "don't pay", 'do not pay', 'payment'],
      text: 'Yes, a missed payment follows a shorter path. If an undisputed invoice is still unpaid **45 days after a written reminder**, that is a material breach and the Provider can terminate **immediately by written notice**, with no further cure period {{4:t3}}. Before that, the Provider may also suspend the services until payment arrives {{3:f3}}.' },
    { id: 'fees', topic: 'fees', keys: ['fee', 'invoice', 'pay', 'price', 'cost', 'interest', 'late', 'billing'],
      text: 'Invoices are issued **monthly in advance** and are due within **30 days** {{3:f1}}. Undisputed late amounts accrue **1% interest per month** {{3:f2}}. Prices can rise once per contract year with 90 days’ notice, capped at **5%** {{3:f4}}.' },
    { id: 'sla', topic: 'sla', keys: ['uptime', 'availab', 'sla', 'service level', 'downtime', 'outage', 'incident', 'credit', 'support'],
      text: 'The Provider commits to **99.5% availability** each calendar month, excluding announced maintenance {{2:s2}}. Priority 1 incidents are acknowledged within **one hour** {{2:s3}}. If availability misses the target, the Customer gets **5% of the monthly fee** back for each 0.5% below target, up to 25% {{2:s4}}.' },
    { id: 'data', topic: 'data', keys: ['data', 'delete', 'return', 'export', 'after termination', 'off-board', 'offboard'],
      text: 'Within **30 days after termination**, the Provider returns Customer Data in a standard, machine-readable format and then securely deletes it {{4:t4}}.' },
    { id: 'confidential', topic: 'security', keys: ['confidential', 'security', 'breach notif', 'incident notif', 'secret', 'nda'],
      text: 'Confidential Information must be protected with reasonable care for **3 years after termination** {{5:c1}}. Security incidents affecting Customer Data must be reported within **72 hours** {{5:c2}}.' },
    { id: 'liability', topic: 'liability', keys: ['liab', 'damages', 'cap', 'sue', 'indemn'],
      text: 'Each party’s total liability is capped at the **fees paid or payable in the 12 months** before the claim {{5:l1}}. The cap does not apply to confidentiality breaches, indemnities or fraud {{5:l2}}.' },
    { id: 'term', topic: 'term', keys: ['how long', 'term', 'renew', 'duration', 'start', 'effective'],
      text: 'The agreement runs for an initial **24 months** from March 1, 2026 {{1:term1}}, then renews automatically for **12-month terms** unless either party gives notice 60 days before the term ends {{1:term2}}.' },
    { id: 'parties', topic: 'parties', keys: ['who are', 'who is', 'who signed', "who's", 'parties', 'party', 'customer', 'provider', 'signed', 'vendor'],
      text: 'The agreement is between **Harborline Freight Ltd.** as Customer and **Brightwater Data Services Inc.** as Provider {{1:p1}}. It is signed for each side by Dana Whitaker and Marcus Bell {{5:sig}}.' },
    { id: 'law', topic: 'law', keys: ['law', 'jurisdiction', 'govern', 'court', 'which state', 'state law', 'delaware'],
      text: 'The agreement is governed by the laws of the **State of Delaware** {{5:g1}}.' },
  ],
  absent: ['discount', 'insurance', 'warrant', 'refund', 'exclusiv', 'non-compete', 'noncompete', 'audit', 'subcontract', 'escrow', 'penalt', 'bonus'],
  insights: {
    summary: 'This is a 24-month master services agreement between Harborline Freight Ltd. and Brightwater Data Services Inc. {{1:p1}}\n- It renews automatically for 12-month terms unless notice is given 60 days ahead {{1:term2}}.\n- The Provider commits to 99.5% monthly availability, with service credits of up to 25% {{2:s2}}{{2:s4}}.\n- Invoices are monthly in advance and due within 30 days {{3:f1}}.\n- Either party can terminate for convenience with 90 days’ notice {{4:t1}}.\n- Liability is capped at 12 months of fees {{5:l1}}.',
    takeaways: 'Key takeaways:\n- Renewal is automatic, so the 60-day notice window matters {{1:term2}}.\n- Price increases are limited to once a year and 5% {{3:f4}}.\n- Downtime is compensated only through service credits {{2:s5}}.\n- Customer Data is returned and deleted within 30 days of termination {{4:t4}}.',
    actions: 'Action items from the agreement:\n- Diary the non-renewal deadline: 60 days before the term ends {{1:term2}}.\n- Raise invoice disputes in writing within 15 days {{3:f5}}.\n- Pay undisputed invoices within 30 days to avoid interest {{3:f1}}{{3:f2}}.\n- Plan the data export before any termination date {{4:t4}}.',
    attention: 'Worth a closer look:\n- An unpaid invoice can lead to immediate termination 45 days after a reminder, without a cure period {{4:t3}}.\n- Service credits are the only money remedy for downtime {{2:s5}}.\n- The liability cap does not cover confidentiality breaches or fraud {{5:l2}}.',
  },
};

export const HANDBOOK: DocSpec = {
  id: 'handbook', name: 'employee-handbook-2026.pdf', size: '286 KB',
  pages: [
    page(
      ['title', 'w0', 'Fieldstone Labs Employee Handbook'],
      ['meta', 'w0m', 'Edition 2026 · People Operations'],
      ['p', 'w1', 'This handbook explains how we work at Fieldstone Labs. It applies to all employees from January 1, 2026, and replaces earlier editions.'],
      ['h', 'wh', '1. Working Hours'],
      ['p', 'hr1', '1.1 Core hours are 10:00 to 16:00 in your local time zone. Outside core hours you can arrange your day with your team.'],
      ['p', 'hr2', '1.2 Meetings should be scheduled within core hours wherever possible.'],
      ['p', 'hr3', '1.3 Overtime must be agreed with your manager in advance.'],
      ['p', 'hr4', '1.4 Your manager confirms your working pattern in writing when you join, and again whenever it changes.'],
      ['p', 'hr5', '1.5 Questions about any section go to People Operations through the HR portal. Where local law gives you more, local law applies.'],
    ),
    page(
      ['h', 'rh', '2. Remote and Hybrid Work'],
      ['p', 'r1', '2.1 Employees may work remotely up to three (3) days per week, agreed with their manager.'],
      ['p', 'r2', '2.2 New remote setups receive a one-time equipment stipend of $400 for a desk, chair or monitor.'],
      ['p', 'r3', '2.3 Fully remote arrangements need approval from your manager and People Operations.'],
      ['p', 'r4', '2.4 When working remotely, use a secure network. Public Wi-Fi requires the company VPN.'],
      ['p', 'r5', '2.5 Log your remote days in the team calendar so colleagues know where you are working.'],
      ['p', 'r6', '2.6 Working from another country for more than ten (10) working days a year needs approval from People Operations in advance.'],
    ),
    page(
      ['h', 'lh', '3. Time Off'],
      ['p', 'l1', '3.1 Full-time employees receive 25 days of paid annual leave per calendar year, plus public holidays.'],
      ['p', 'l2', '3.2 Up to 5 unused days carry over to the next year and must be used by March 31.'],
      ['p', 'l3', '3.3 For sickness of up to 3 days you can self-certify. Longer absences need a doctor’s note.'],
      ['p', 'l4', '3.4 Request leave in the HR portal at least two weeks ahead for absences longer than three days.'],
      ['p', 'l5', '3.5 Your manager approves leave in the HR portal. If two requests in a team overlap, the earlier request takes priority.'],
    ),
    page(
      ['h', 'eh', '4. Expenses'],
      ['p', 'e1', '4.1 Submit expenses with receipts within 30 days of purchase.'],
      ['p', 'e2', '4.2 Meals while travelling are reimbursed up to $50 per day.'],
      ['p', 'e3', '4.3 Book travel through the company travel portal. Economy class applies to flights under six (6) hours.'],
      ['h', 'sh', '5. Devices and Security'],
      ['p', 'sec1', '5.1 Laptops must use full-disk encryption, and multi-factor authentication is required for all company accounts.'],
      ['p', 'sec2', '5.2 Report a lost or stolen device to IT within 24 hours.'],
      ['p', 'sec3', '5.3 Install software only from the company app catalogue.'],
    ),
  ],
  answers: [
    { id: 'remote', topic: 'remote', keys: ['remote', 'home', 'hybrid', 'wfh', 'office'],
      text: 'You can work remotely **up to 3 days per week**, agreed with your manager {{2:r1}}. New remote setups also get a one-time **$400 equipment stipend** {{2:r2}}. Fully remote arrangements need approval from your manager and People Operations {{2:r3}}.' },
    { id: 'stipend', topic: 'remote', keys: ['stipend', 'equipment', 'desk', 'chair', 'monitor'],
      text: 'New remote setups receive a **one-time $400 stipend** for a desk, chair or monitor {{2:r2}}.' },
    { id: 'hours', topic: 'hours', keys: ['hours', 'core', 'schedule', 'start time', 'meeting', 'overtime'],
      text: 'Core hours are **10:00 to 16:00** in your local time zone {{1:hr1}}, and meetings should fall inside them where possible {{1:hr2}}. Overtime needs your manager’s agreement in advance {{1:hr3}}.' },
    { id: 'leave', topic: 'leave', keys: ['leave', 'vacation', 'holiday', 'pto', 'days off', 'time off', 'annual'],
      text: 'Full-time employees get **25 days of paid annual leave** a year, plus public holidays {{3:l1}}. Absences longer than three days should be requested **two weeks ahead** in the HR portal {{3:l4}}.' },
    { id: 'carry', topic: 'leave', follow: 'leave', keys: ['carry', 'unused', 'roll over', 'rollover', 'next year', 'keep'],
      text: 'Yes, up to **5 unused days** carry over to the next year, and they must be used **by March 31** {{3:l2}}.' },
    { id: 'sick', topic: 'sick', keys: ['sick', 'ill', 'doctor', 'medical'],
      text: 'For sickness of **up to 3 days** you can self-certify; longer absences need a doctor’s note {{3:l3}}.' },
    { id: 'expenses', topic: 'expenses', keys: ['expense', 'receipt', 'reimburs', 'meal', 'travel', 'claim'],
      text: 'Submit expenses with receipts **within 30 days** of purchase {{4:e1}}. Meals while travelling are reimbursed up to **$50 per day** {{4:e2}}.' },
    { id: 'security', topic: 'security', keys: ['security', 'laptop', 'device', 'lost', 'stolen', 'mfa', 'password', 'vpn', 'encrypt', 'wi-fi', 'wifi'],
      text: 'Laptops need **full-disk encryption** and every company account needs **multi-factor authentication** {{4:sec1}}. A lost or stolen device must be reported to IT **within 24 hours** {{4:sec2}}. On public Wi-Fi, use the company VPN {{2:r4}}.' },
  ],
  absent: ['bonus', 'salary', 'raise', 'parental', 'maternity', 'paternity', 'pension', '401k', 'gym', 'parking', 'pet', 'stock', 'equity', 'discount', 'dress code', 'promotion'],
  insights: {
    summary: 'The Fieldstone Labs handbook sets the working rules for 2026 {{1:w1}}\n- Core hours are 10:00–16:00 local time {{1:hr1}}.\n- Up to 3 remote days a week, plus a $400 setup stipend {{2:r1}}{{2:r2}}.\n- 25 days of annual leave, with 5 days of carry-over until March 31 {{3:l1}}{{3:l2}}.\n- Expenses within 30 days; meals up to $50 a day {{4:e1}}{{4:e2}}.\n- Encryption and MFA are required on company devices {{4:sec1}}.',
    takeaways: 'Key takeaways:\n- Remote work is flexible but capped at 3 days a week {{2:r1}}.\n- Carried-over leave expires on March 31 {{3:l2}}.\n- Short sickness can be self-certified {{3:l3}}.\n- Lost devices must be reported within 24 hours {{4:sec2}}.',
    actions: 'Action items for employees:\n- Agree your remote days with your manager {{2:r1}}.\n- Book longer leave two weeks ahead in the HR portal {{3:l4}}.\n- File receipts within 30 days {{4:e1}}.\n- Turn on MFA for every company account {{4:sec1}}.',
    attention: 'Worth a closer look:\n- Unused leave above 5 days does not carry over {{3:l2}}.\n- Public Wi-Fi is only allowed through the company VPN {{2:r4}}.\n- Fully remote work needs two approvals {{2:r3}}.',
  },
};

export const SCANNED = { id: 'scan', name: 'scanned-invoices.pdf', size: '2.1 MB', pages: 3 };

export const DOCS: DocSpec[] = [AGREEMENT, HANDBOOK];
export const docSpec = (id: string) => DOCS.find(doc => doc.id === id);
