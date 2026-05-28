// Sample contracts pre-loaded into the ready queue on server startup.
// Kept concise so demo reviews complete quickly.

export interface ContractFixture {
  filename: string;
  text: string;
}

export const FIXTURES: ContractFixture[] = [
  {
    filename: 'MSA-DataEdge-BlueStar.docx',
    text: `MASTER SERVICES AGREEMENT
Contract No.: MSA-2025-DE-041

This Master Services Agreement ("Agreement") is entered into as of March 1, 2025 by and between:

DataEdge Consulting LLC, a Delaware limited liability company ("Service Provider"); and
BlueStar Financial Corp., a New York corporation ("Client").

1. SERVICES
Service Provider shall provide data engineering, analytics, and cloud infrastructure services as described in Statements of Work. Service Provider may assign any personnel at its sole discretion and may subcontract work without Client approval.

2. FEES AND PAYMENT
Client shall pay invoices within fifteen (15) days of receipt. Late payments accrue interest at 1.5% per month. Service Provider may suspend services immediately upon any overdue payment without liability. All fees are non-refundable.

3. INTELLECTUAL PROPERTY
All deliverables, methodologies, code, models, and tools created under this Agreement shall remain the sole property of Service Provider. Client receives only a non-exclusive, revocable, non-transferable license to use deliverables during the term. Upon termination for any reason, all licenses terminate immediately.

4. WARRANTIES
SERVICE PROVIDER PROVIDES ALL SERVICES "AS IS" WITHOUT WARRANTY OF ANY KIND. SERVICE PROVIDER EXPRESSLY DISCLAIMS ALL WARRANTIES INCLUDING FITNESS FOR A PARTICULAR PURPOSE AND NON-INFRINGEMENT.

5. LIMITATION OF LIABILITY
Service Provider's total aggregate liability shall not exceed fees paid in the preceding thirty (30) days or $5,000, whichever is less. Client's liability is unlimited. Neither party shall be liable for indirect or consequential damages, except that this limitation does not apply to Client's payment obligations.

6. INDEMNIFICATION
Client shall indemnify Service Provider against all third-party claims arising from Client's use of deliverables. Service Provider's indemnification obligations are limited to $5,000 and require Client to provide notice within 3 business days.

7. TERM AND TERMINATION
Initial term of two (2) years, auto-renewing for one-year periods unless cancelled with 180 days notice. Service Provider may terminate for convenience on 30 days notice; Client shall pay all fees through end of the current contract year. Client may terminate only for material uncured breach after a 90-day cure period.

8. CONFIDENTIALITY
Client shall keep all Service Provider methodologies and pricing confidential for 7 years. Service Provider's obligations are limited to Client's personal data and survive for 1 year post-termination.

9. NON-SOLICITATION
During the term and for 24 months thereafter, Client may not solicit or hire any Service Provider employee or contractor. Service Provider has no corresponding obligation.

10. GOVERNING LAW
This Agreement is governed by the laws of Delaware. All disputes shall be resolved by binding arbitration in Wilmington, Delaware at Client's election. Client waives the right to a jury trial.

IN WITNESS WHEREOF, the parties have executed this Agreement.

DATAEDGE CONSULTING LLC          BLUESTAR FINANCIAL CORP.
By: ___________________          By: ___________________
Name: Sarah Chen                 Name: Marcus Webb
Title: CEO                       Title: VP Procurement`,
  },

  {
    filename: 'SOW-TechWave-Orion-Retail.docx',
    text: `STATEMENT OF WORK
SOW No.: TW-OR-2025-07
Issued under Master Services Agreement dated January 10, 2025

Service Provider: TechWave Solutions Inc.
Client: Orion Retail Group LLC
SOW Date: April 15, 2025
Project: Mobile Commerce Platform — iOS & Android

1. PROJECT OVERVIEW
TechWave shall design, develop, and launch a mobile commerce application for iOS and Android. The platform shall be "modern," "scalable," and "enterprise-grade" to support Orion's projected growth.

2. SCOPE OF WORK
TechWave shall deliver a complete mobile commerce solution including storefront, product catalog, cart and checkout, payment processing, order tracking, push notifications, and loyalty program integration. Additional features may be added by Client at any time during development. TechWave agrees to accommodate reasonable scope changes without adjustment to the fixed fee.

3. TIMELINE
Phase 1 — Design: 4 weeks from kickoff
Phase 2 — Development: 10 weeks
Phase 3 — QA and Launch: 3 weeks
Total: 17 weeks. Time is of the essence.

4. FEES AND PAYMENT
Fixed project fee: $340,000
  • 40% ($136,000) due upon SOW execution
  • 30% ($102,000) due upon Phase 2 completion
  • 20% ($68,000) due upon Phase 3 completion
  • 10% ($34,000) due 90 days post-launch

Change orders beyond "reasonable" scope at $220/hour, due within 7 days of invoice.
If Client delays payment by more than 5 days, TechWave may suspend all work and retain all fees paid as liquidated damages.

5. ACCEPTANCE
Deliverables shall be deemed accepted if Client does not provide written rejection within 3 business days of delivery. If a deliverable is rejected twice, TechWave may deem it accepted and invoice accordingly. "Completion" shall be determined by TechWave in its reasonable discretion based on substantial functionality.

6. PERSONNEL
TechWave may staff this project with employees, contractors, or offshore resources at its discretion, with approximately 70% of development performed offshore. No key-person protections apply.

7. WARRANTIES
TechWave warrants the platform will be free from material defects for 30 days post-launch. After this period, any support requires a separate paid maintenance agreement.

8. INTELLECTUAL PROPERTY
All custom code is owned by Client upon receipt of final payment. TechWave retains rights to all frameworks and components used in development.

9. PENALTIES
If TechWave misses a milestone by more than 14 days, Client may assess a penalty of $2,500 per week, capped at $10,000 total across all milestones.

10. GOVERNING LAW
Texas law governs. Disputes resolved in Harris County, Texas courts.

TECHWAVE SOLUTIONS INC.          ORION RETAIL GROUP LLC
By: ___________________          By: ___________________
Name: Jordan Park                Name: Carol Nguyen
Title: VP Delivery               Title: CTO`,
  },

  {
    filename: 'NDA-Vertex-Cascade.docx',
    text: `NON-DISCLOSURE AGREEMENT

This Non-Disclosure Agreement ("Agreement") is entered into as of May 1, 2025 by and between:

Vertex Systems Inc., a California corporation ("Disclosing Party"); and
Cascade Partners LLC, a Washington limited liability company ("Receiving Party").

RECITALS
The parties wish to explore a potential business relationship involving Vertex's proprietary AI infrastructure platform ("Opportunity"). In connection with this exploration, Vertex may disclose certain confidential information to Cascade.

1. DEFINITION OF CONFIDENTIAL INFORMATION
"Confidential Information" means any and all information disclosed by Vertex to Cascade, in any form, including but not limited to: technical data, trade secrets, source code, algorithms, product plans, pricing, customer lists, business strategies, financial information, and any information marked as confidential or that a reasonable person would understand to be confidential given the circumstances of disclosure. Confidential Information includes all information provided prior to the date of this Agreement.

2. OBLIGATIONS
Receiving Party shall: (a) hold all Confidential Information in strict confidence using no less than the highest degree of care it uses for its own most sensitive information; (b) not disclose Confidential Information to any third party without Disclosing Party's prior written consent; (c) use Confidential Information solely to evaluate the Opportunity; (d) limit access to those employees with a strict need to know; and (e) immediately notify Disclosing Party of any unauthorized disclosure.

3. TERM
This Agreement shall remain in effect for 7 years from the date hereof. Obligations with respect to trade secrets shall survive indefinitely.

4. RETURN OF INFORMATION
Upon Disclosing Party's request, Receiving Party shall promptly return or certifiably destroy all Confidential Information and copies thereof within 24 hours.

5. NO LICENSE
Nothing in this Agreement grants Receiving Party any rights in or to the Confidential Information except the limited right to evaluate the Opportunity. Receiving Party shall not reverse engineer, decompile, or use Confidential Information to develop competing products for a period of 5 years.

6. REMEDIES
Receiving Party acknowledges that breach of this Agreement would cause irreparable harm for which monetary damages would be inadequate. Disclosing Party shall be entitled to seek injunctive relief without the requirement to post bond. Receiving Party shall be liable for all damages, costs, and attorneys' fees arising from any breach.

7. RESIDUALS
Receiving Party may not use or apply any Confidential Information in any future project or engagement, even in the form of general knowledge retained by its employees, without prior written consent.

8. MUTUAL OBLIGATIONS
This Agreement is one-directional. Cascade has no confidentiality obligations to Vertex under this Agreement.

9. GOVERNING LAW
This Agreement is governed by California law. Any disputes shall be brought exclusively in the state or federal courts of Santa Clara County, California.

IN WITNESS WHEREOF, the parties have executed this Agreement.

VERTEX SYSTEMS INC.              CASCADE PARTNERS LLC
By: ___________________          By: ___________________
Name: Elena Vasquez              Name: Thomas Huang
Title: General Counsel           Title: Managing Partner`,
  },
];
