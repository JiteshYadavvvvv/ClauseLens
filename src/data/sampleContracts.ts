import type { ContractPreset } from '../types/clause'

export const SAMPLE_CONTRACTS: ContractPreset[] = [
  {
    id: 'freelance-software-agreement',
    name: 'Freelance Software Agreement',
    category: 'Independent Contractor',
    summary: '9-clause software development contract mixing standard milestone billing with sweeping IP assignment, uncapped indemnity, and a 60-day auto-renewal retainer trap.',
    text: `1. Scope of Services and Deliverables
Contractor agrees to design, develop, and deliver the web application modules specified in Statement of Work A. Each milestone deliverable will be submitted to Client through the agreed repository, and Client shall have 5 business days following delivery to inspect the milestone and provide written acceptance or a specific list of reproducible defects.

2. Compensation and Payment Schedule
Client shall pay Contractor a fixed fee of $18,000 divided into three equal milestone installments of $6,000. Invoices are payable net 30 days from receipt. Undisputed amounts remaining unpaid past 30 days will accrue interest at 1.5% per month until paid in full, and Contractor may pause milestone work upon 5 days written notice of overdue payment.

3. Intellectual Property and Prior Inventions Assignment
Contractor hereby irrevocably assigns to Client all right, title, and interest worldwide in all deliverables, source code, ideas, inventions, and works of authorship conceived, developed, or reduced to practice by Contractor during the term of this Agreement, whether or not created during working hours or using Client equipment. All prior developer utilities, libraries, or pre-existing codebases referenced or integrated by Contractor into the deliverables are likewise assigned in full as work made for hire, and Contractor waives all moral rights therein.

4. Post-Engagement Non-Competition and Solicitation
For a period of 18 months following expiration or termination of this Agreement for any reason, Contractor shall not directly or indirectly develop software for, advise, or accept engagements from any business offering workflow automation or document review tools within North America or Europe, nor solicit any employee or customer of Client.

5. Mutual Confidentiality
Each party agrees to hold the other party's non-public technical, financial, and product information in strict confidence using at least reasonable care and not to disclose such information to third parties. Confidentiality obligations survive termination for 3 years, and each party shall return or certify destruction of confidential materials within 10 business days of written request.

6. Warranty and Defect Remediation
Contractor warrants that for 30 days following final acceptance, the delivered software will substantially conform to the written specifications in Statement of Work A. Contractor's sole obligation under this warranty is to use commercially reasonable efforts to patch reported defects within 10 business days of written notice.

7. Broad Indemnification and Defense
Contractor shall indemnify, defend, and hold harmless Client and its officers, affiliates, and customers from and against any and all third-party claims, liabilities, damages, fines, settlements, and attorneys' fees arising out of or in any way connected to the Services, Contractor's code, or any alleged breach of this Agreement. Contractor's indemnification obligation is uncapped and excludes any limitation of liability, and Client retains sole discretion to select counsel and approve settlements at Contractor's expense.

8. Term, 60-Day Auto-Renewal, and Termination
Following initial milestone delivery, this Agreement transitions into an ongoing monthly support retainer at $2,500 per month for an initial 12-month term. The retainer shall automatically renew for successive 12-month periods unless Contractor provides written notice of non-renewal at least 60 days prior to the end of the then-current term. Client may terminate this Agreement for convenience at any time upon 7 days written notice with no early termination fee or payment for unbilled work in progress.

9. Independent Contractor Status and Governing Law
Contractor performs all Services as an independent contractor and remains solely responsible for all federal, state, and local taxes, insurance, and benefits. Nothing in this Agreement creates an employment, partnership, or agency relationship. This Agreement is governed by the laws of the State of Delaware.`,
  },
  {
    id: 'residential-apartment-lease',
    name: 'Residential Apartment Lease',
    category: 'Residential Real Estate',
    summary: '9-clause residential lease pairing standard rent and entry protections with a 60-day auto-renewal lock-in, unilateral fee hikes, early break penalties, and negligence waivers.',
    text: `1. Premises, Occupancy, and Lease Term
Landlord leases to Tenant the residential unit located at 418 Mercer Street, Apartment 4B, for a primary term of 12 months commencing on January 1, 2027 and ending on December 31, 2027. The Premises shall be occupied exclusively as a private residence by the named Tenant and approved household members listed on the lease application.

2. Monthly Rent and Grace Period
Tenant agrees to pay base monthly rent of $2,450 on or before the 1st day of each calendar month. Tenant is granted a 5-day grace period through the 5th of the month before a late fee of $50 is assessed. Returned or dishonored payments are subject to a bank reimbursement charge not to exceed $35.

3. Security Deposit and Itemized Accounting
Upon execution of this Lease, Tenant shall deposit $2,450 as security for performance of Tenant obligations. Landlord will hold the deposit in a segregated escrow account and, within 30 days after Tenant surrenders keys and vacates the Premises, return the balance together with a written itemized statement of any lawful deductions for unpaid rent or damage beyond normal wear and tear.

4. Automatic Renewal and 60-Day Notice Requirement
This Lease shall automatically renew for a full 12-month fixed term at the conclusion of the initial term unless Tenant delivers signed written notice of intent to vacate at least 60 days prior to the expiration date. Failure to submit timely notice within the 60-day window binds Tenant to an additional 12-month commitment at Landlord's prevailing renewal rate, regardless of whether Landlord provides a renewal rate quote prior to the notice deadline.

5. Unilateral Fee Adjustments and Surcharges
In addition to base rent, Landlord reserves the sole right to adjust existing amenity, trash, water allocation, parking, and administrative processing fees, or introduce new building service charges at any time during the Lease term upon 15 days written notice to Tenant. Tenant waives any right to withhold payment or terminate this Lease due to such fee increases, which shall be deemed enforceable as additional rent.

6. Repairs, Maintenance, and Landlord Entry
Landlord shall maintain all structural components, plumbing mains, heating, cooling, and common areas in habitable condition and respond to urgent repair requests within 48 hours. Except in an emergency threatening life or property, Landlord shall provide at least 24 hours advance written notice before entering the Premises during reasonable daytime hours for inspection or repairs.

7. Subletting Prohibition and Early Termination Penalty
Tenant shall not assign this Lease or sublet any portion of the Premises without Landlord's prior written consent, which may be withheld for any reason. If Tenant terminates or vacates prior to the expiration of the fixed or renewed term, Tenant must provide 60 days written notice, pay an early termination liquidated penalty equal to 3 months of base rent, and forfeit the full security deposit.

8. Broad Indemnification and Landlord Liability Waiver
Tenant agrees to release, waive all claims against, and broadly indemnify, defend, and hold harmless Landlord and its property managers from any and all liability, property damage, theft, or personal injury occurring in or around the Premises or common areas, regardless of cause and explicitly including losses resulting from Landlord's ordinary negligence or building maintenance delays.

9. Quiet Enjoyment and Community Rules
Provided Tenant complies with rent obligations and building rules, Tenant is entitled to peaceful and quiet enjoyment of the Premises throughout the tenancy. Quiet hours shall be observed daily between 10:00 PM and 7:00 AM, and Tenant shall dispose of household waste in designated building receptacles.`,
  },
  {
    id: 'enterprise-saas-terms',
    name: 'Enterprise SaaS Terms',
    category: 'B2B Cloud Subscription',
    summary: '10-clause B2B software subscription agreement combining solid security and SLA commitments with unilateral price hikes, 60-day renewal lock-in, AI training rights, and asymmetric indemnity.',
    text: `1. Subscription Grant and Authorized Users
Subject to timely payment of applicable fees, Vendor grants Customer a non-exclusive, non-transferable right during the Subscription Term to access and use the cloud platform for Customer's internal business operations up to the licensed seat count specified in the Order Form.

2. Service Availability and Support SLA
Vendor commits to 99.9% monthly platform uptime excluding scheduled maintenance windows announced at least 48 hours in advance. If monthly uptime falls below 99.9%, Customer may request a service credit equal to 10% of the monthly subscription fee within 15 days of the end of the affected calendar month.

3. Fees, Payment Terms, and Unilateral Price Increases
Annual subscription fees are invoiced upfront and due within 15 days of invoice date without setoff or deduction. Vendor reserves the right to unilaterally modify subscription rates, increase per-seat pricing without cap, and introduce new usage-based overage fees at any time upon 30 days email notice to Customer's billing contact, with updated charges taking effect on the next billing cycle or renewal period.

4. Subscription Term and 60-Day Auto-Renewal
The initial Subscription Term is 12 months from the Effective Date and shall automatically renew for successive 12-month periods unless Customer submits a formal non-renewal notice through Vendor's billing portal at least 60 days and no more than 90 days prior to the expiration of the current term. Cancellation requests submitted outside that 30-day window or via email rather than the portal are void.

5. Customer Data and Perpetual AI Model Training License
Customer retains ownership of all raw documents uploaded to the platform. However, Customer grants Vendor a perpetual, irrevocable, worldwide, royalty-free license to copy, analyze, aggregate, and use Customer Data, uploaded clauses, and system telemetry to train, fine-tune, and commercialize Vendor's machine learning models and derivative analytics products, and this license survives termination indefinitely.

6. Information Security and Breach Notification
Vendor maintains an independently audited SOC 2 Type II program, encrypts Customer Data at rest using AES-256 and in transit via TLS 1.3, and will notify Customer within 72 hours after confirming any unauthorized disclosure of Customer Data. Vendor shall provide current audit summaries once annually upon written request.

7. Confidentiality
Each party will protect the other party's Confidential Information with the same degree of care it uses for its own confidential materials, and never less than reasonable care. Standard exclusions apply to publicly available or independently developed information, and confidentiality obligations remain in effect for 3 years after termination.

8. Asymmetric Indemnification and Limitation of Liability
Vendor's total aggregate liability arising out of or related to this Agreement, regardless of legal theory, shall not exceed the subscription fees actually paid by Customer during the 3 months immediately preceding the event giving rise to the claim. Conversely, Customer agrees to broadly indemnify, defend, and hold harmless Vendor from all third-party claims, regulatory inquiries, damages, and legal expenses arising from Customer Data, user permissions, or Customer's use of the platform, with no monetary cap on Customer's indemnification obligations.

9. Suspension and Termination Restrictions
Vendor may immediately suspend Customer's access upon 5 days notice if any invoice remains overdue or if Vendor reasonably determines Customer's usage creates operational risk. Customer may terminate this Agreement only for Vendor's uncured material breach following 30 days written cure notice and may not terminate for convenience or receive pro-rata refunds of prepaid annual fees.

10. Governing Law and Mandatory Binding Arbitration
This Agreement is governed by the laws of the State of California without regard to conflict-of-laws principles. Following a 30-day informal executive negotiation period, any unresolved dispute shall be finally settled by binding individual arbitration administered under commercial arbitration rules, and both parties waive any right to participate in a class action or jury trial.`,
  },
]

