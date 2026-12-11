import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface ContractTemplateDef {
  id: string;
  title: string;
  category: 'Legal' | 'Business' | 'Real Estate' | 'HR' | 'Sales';
  badge: string;
  summary: string;
  filename: string;
  parties: [string, string];
  sections: { heading: string; body: string }[];
}

export const CONTRACT_TEMPLATES: ContractTemplateDef[] = [
  {
    id: 'mutual-nda',
    title: 'Mutual Non-Disclosure Agreement (NDA)',
    category: 'Legal',
    badge: 'Most Popular',
    summary: 'Protect confidential business, technical, and financial information exchanged between two parties.',
    filename: 'Mutual_NDA_Template_ISASign.pdf',
    parties: ['Disclosing / Receiving Party A', 'Disclosing / Receiving Party B'],
    sections: [
      {
        heading: '1. Purpose & Definition of Confidential Information',
        body: 'The Parties intend to explore a potential business relationship ("Purpose"). "Confidential Information" includes all non-public business, technical, product, financial, pricing, customer, or intellectual property information disclosed in written, electronic, or oral form.',
      },
      {
        heading: '2. Confidentiality Obligations',
        body: 'Each Receiving Party agrees to hold Confidential Information in strict confidence, use it solely for the Purpose, and not disclose it to any third party without prior written consent, except to employees or advisors bound by written confidentiality obligations.',
      },
      {
        heading: '3. Exclusions & Term',
        body: 'Confidentiality obligations do not apply to information that becomes publicly available without breach, was already lawfully known, or is independently developed. This Agreement remains in effect for three (3) years from the Effective Date.',
      },
      {
        heading: '4. Electronic Execution',
        body: 'This Agreement may be executed electronically under ESIGN, UETA, PIPEDA, and eIDAS, and sealed with a tamper-proof cryptographic hash.',
      },
    ],
  },
  {
    id: 'independent-contractor',
    title: 'Independent Contractor Agreement',
    category: 'Business',
    badge: 'Freelance & Agency',
    summary: 'Define scope of work, payment milestones, intellectual property ownership, and independent status.',
    filename: 'Independent_Contractor_Agreement_ISASign.pdf',
    parties: ['Client / Company', 'Independent Contractor'],
    sections: [
      {
        heading: '1. Scope of Services',
        body: 'Contractor agrees to perform the professional services described in the attached Statement of Work ("Services") in a diligent, workmanlike manner according to agreed timelines.',
      },
      {
        heading: '2. Compensation & Invoicing',
        body: 'Client shall pay Contractor the agreed fee of $[Amount] upon completion of milestones or net [15/30] days from receipt of invoice. Contractor is solely responsible for all applicable taxes and insurance.',
      },
      {
        heading: '3. Independent Status & Intellectual Property',
        body: 'Contractor is an independent contractor and not an employee of Client. Upon full payment, all custom deliverables created specifically under this Agreement transfer to Client.',
      },
      {
        heading: '4. Confidentiality & Termination',
        body: 'Either party may terminate this Agreement with fourteen (14) days written notice. Client shall compensate Contractor for all approved work completed prior to termination.',
      },
    ],
  },
  {
    id: 'consulting-msa',
    title: 'Consulting & Master Services Agreement (MSA)',
    category: 'Business',
    badge: 'B2B Standard',
    summary: 'Comprehensive framework for ongoing B2B advisory, software, or professional services engagements.',
    filename: 'Consulting_MSA_Template_ISASign.pdf',
    parties: ['Client Organization', 'Service Provider'],
    sections: [
      {
        heading: '1. Master Framework & Statements of Work',
        body: 'This Master Services Agreement governs all Statements of Work ("SOW") executed by the Parties. Each SOW specifies project deliverables, timelines, acceptance criteria, and fees.',
      },
      {
        heading: '2. Fees, Expenses & Payment Terms',
        body: 'Invoices are payable within thirty (30) days of receipt. Pre-approved out-of-pocket expenses will be reimbursed at actual cost with supporting receipts.',
      },
      {
        heading: '3. Data Privacy & Security',
        body: 'Provider shall safeguard all Client data using industry-standard administrative and technical controls and shall not transmit confidential client files to unauthorized third parties.',
      },
      {
        heading: '4. Limitation of Liability & Governing Law',
        body: 'Neither party is liable for indirect or consequential damages. Aggregate liability under this Agreement is limited to fees paid during the preceding twelve (12) months.',
      },
    ],
  },
  {
    id: 'residential-sublease',
    title: 'Residential Sublease Agreement',
    category: 'Real Estate',
    badge: 'Real Estate',
    summary: 'Formalize subletting terms, monthly rent, security deposit, utilities, and landlord consent.',
    filename: 'Residential_Sublease_Agreement_ISASign.pdf',
    parties: ['Sublessor (Current Tenant)', 'Sublessee (New Occupant)'],
    sections: [
      {
        heading: '1. Premises & Sublease Term',
        body: 'Sublessor agrees to sublease the residential premises located at [Property Address] to Sublessee beginning on [Start Date] and ending on [End Date], subject to the Master Lease.',
      },
      {
        heading: '2. Monthly Rent & Security Deposit',
        body: 'Sublessee agrees to pay monthly rent of $[Rent Amount] due on the 1st of each month, plus a refundable security deposit of $[Deposit Amount] held against unpaid rent or damages beyond normal wear and tear.',
      },
      {
        heading: '3. Utilities, Maintenance & House Rules',
        body: 'Sublessee shall maintain the premises in clean, good condition, comply with all Master Lease rules and building bylaws, and pay agreed utility shares on time.',
      },
      {
        heading: '4. Landlord Consent & Condition Report',
        body: 'This Sublease is subject to written Landlord consent where required by the Master Lease. Both Parties confirm inspection of the premises prior to occupancy.',
      },
    ],
  },
  {
    id: 'employment-offer',
    title: 'Employment Offer Letter',
    category: 'HR',
    badge: 'HR & Hiring',
    summary: 'Extend a formal job offer detailing title, start date, base salary, benefits, and confidentiality.',
    filename: 'Employment_Offer_Letter_ISASign.pdf',
    parties: ['Employer / Authorized Officer', 'Candidate / New Hire'],
    sections: [
      {
        heading: '1. Position, Reporting & Start Date',
        body: 'We are pleased to offer you the position of [Job Title] reporting to [Manager Name], with an anticipated start date of [Start Date] at our [Location / Remote] office.',
      },
      {
        heading: '2. Compensation & Benefits',
        body: 'Your starting annual base salary will be $[Annual Salary], paid on a [bi-weekly/semi-monthly] payroll schedule, subject to standard statutory withholdings, plus eligibility for company benefits and paid vacation.',
      },
      {
        heading: '3. Confidentiality & Company Policies',
        body: 'As a condition of employment, you agree to abide by company policies and execute the standard Confidentiality and Intellectual Property Assignment Agreement.',
      },
      {
        heading: '4. Acceptance of Offer',
        body: 'Please indicate your acceptance of this offer by signing and dating below on or before [Expiration Date]. We look forward to welcoming you to the team.',
      },
    ],
  },
  {
    id: 'consignment-agreement',
    title: 'Consignment Sales Agreement',
    category: 'Sales',
    badge: 'Retail & Trade',
    summary: 'Outline consigned merchandise, commission split, payout schedule, and unsold item return terms.',
    filename: 'Consignment_Agreement_ISASign.pdf',
    parties: ['Consignor (Goods Owner)', 'Consignee (Seller / Gallery)'],
    sections: [
      {
        heading: '1. Consigned Merchandise & Title',
        body: 'Consignor delivers the itemized goods ("Merchandise") to Consignee for retail sale on consignment. Title to the Merchandise remains with Consignor until sold to a bona fide purchaser.',
      },
      {
        heading: '2. Pricing, Commission & Payouts',
        body: 'Consignee shall retain a commission of [Percent]% of the gross sale price and remit the remaining [Percent]% net proceeds to Consignor within [7/15] days following each monthly sales statement.',
      },
      {
        heading: '3. Care, Risk of Loss & Insurance',
        body: 'Consignee agrees to display and store the Merchandise with reasonable care and maintain appropriate commercial insurance covering loss, theft, or damage while in Consignee custody.',
      },
      {
        heading: '4. Consignment Period & Return of Unsold Goods',
        body: 'This Agreement continues for [90] days unless renewed in writing. Unsold Merchandise shall be returned to Consignor in original condition upon termination.',
      },
    ],
  },
  {
    id: 'bill-of-sale',
    title: 'General Bill of Sale',
    category: 'Sales',
    badge: 'Asset Transfer',
    summary: 'Document transfer of ownership for equipment, vehicles, or business assets with clear payment proof.',
    filename: 'General_Bill_of_Sale_ISASign.pdf',
    parties: ['Seller', 'Buyer'],
    sections: [
      {
        heading: '1. Sale & Transfer of Property',
        body: 'For valuable consideration of $[Purchase Price], receipt of which is hereby acknowledged, Seller hereby sells, transfers, and conveys full ownership of the described item(s) ("[Item Description / Serial #]") to Buyer.',
      },
      {
        heading: '2. Seller Warranty of Clear Title',
        body: 'Seller represents and warrants that Seller is the lawful owner of the Property, has full authority to sell it, and that the Property is free from all liens, encumbrances, and claims.',
      },
      {
        heading: '3. As-Is Condition & Delivery',
        body: 'Except as expressly stated in writing, Buyer accepts the Property in "AS-IS" condition following inspection. Risk of loss transfers to Buyer upon delivery and execution.',
      },
      {
        heading: '4. Signatures & Receipt',
        body: 'Both Seller and Buyer confirm the accuracy of the purchase price and item description by signing electronically below.',
      },
    ],
  },
  {
    id: 'letter-of-intent',
    title: 'Business Letter of Intent (LOI)',
    category: 'Legal',
    badge: 'Deals & M&A',
    summary: 'Capture key commercial terms, exclusivity window, and timeline before drafting a definitive agreement.',
    filename: 'Business_Letter_of_Intent_ISASign.pdf',
    parties: ['Proposing Party', 'Receiving Party'],
    sections: [
      {
        heading: '1. Proposed Transaction Summary',
        body: 'This Letter of Intent outlines the principal commercial terms under which the Parties intend to negotiate a definitive agreement regarding [Project / Acquisition / Partnership Description].',
      },
      {
        heading: '2. Key Economic Terms & Target Closing',
        body: 'Subject to due diligence and definitive documentation, the Parties anticipate total consideration of $[Amount / Terms] with a target closing date of [Target Date].',
      },
      {
        heading: '3. Confidentiality & Exclusivity Window',
        body: 'Both Parties agree to keep the existence and terms of this Letter strictly confidential. For a period of [30/45] days, the Parties will negotiate exclusively in good faith.',
      },
      {
        heading: '4. Non-Binding Nature (Except Confidentiality)',
        body: 'Except for Section 3 (Confidentiality & Exclusivity), this Letter reflects the Parties’ mutual intent only and does not create a legally binding obligation until a definitive contract is signed.',
      },
    ],
  },
];

export async function generateContractTemplatePdf(template: ContractTemplateDef): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]); // US Letter
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const margin = 52;
  const maxWidth = 612 - margin * 2;
  let y = 735;

  // Top Header Accent Bar
  page.drawRectangle({ x: 0, y: 782, width: 612, height: 10, color: rgb(0.06, 0.72, 0.51) });

  // Eyebrow
  page.drawText('ISA SIGN™ READY-TO-SIGN TEMPLATE  •  ZERO-CLOUD PRIVACY SUITE', {
    x: margin,
    y,
    size: 8.5,
    font: fontBold,
    color: rgb(0.05, 0.58, 0.42),
  });
  y -= 24;

  // Title
  page.drawText(template.title, {
    x: margin,
    y,
    size: 18,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16),
  });
  y -= 18;

  // Metadata line
  page.drawText('Effective Date: ______________________    Reference / Ref #: ___________________', {
    x: margin,
    y,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.28, 0.34, 0.42),
  });
  y -= 14;

  // Divider line
  page.drawLine({
    start: { x: margin, y },
    end: { x: 612 - margin, y },
    thickness: 1,
    color: rgb(0.82, 0.86, 0.91),
  });
  y -= 20;

  // Parties box
  page.drawRectangle({
    x: margin,
    y: y - 44,
    width: maxWidth,
    height: 48,
    color: rgb(0.96, 0.98, 0.99),
    borderColor: rgb(0.82, 0.87, 0.92),
    borderWidth: 1,
  });
  page.drawText(`Party 1 (${template.parties[0]}): ___________________________________________`, {
    x: margin + 12,
    y: y - 16,
    size: 9.5,
    font: fontBold,
    color: rgb(0.1, 0.14, 0.22),
  });
  page.drawText(`Party 2 (${template.parties[1]}): ___________________________________________`, {
    x: margin + 12,
    y: y - 34,
    size: 9.5,
    font: fontBold,
    color: rgb(0.1, 0.14, 0.22),
  });
  y -= 66;

  // Helper to wrap text cleanly
  const drawWrapped = (text: string, size: number, font: typeof fontRegular, color: ReturnType<typeof rgb>, lineGap = 14) => {
    const words = text.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) > maxWidth) {
        page.drawText(line, { x: margin, y, size, font, color });
        y -= lineGap;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) {
      page.drawText(line, { x: margin, y, size, font, color });
      y -= lineGap;
    }
  };

  // Clauses
  for (const sec of template.sections) {
    page.drawText(sec.heading, {
      x: margin,
      y,
      size: 11,
      font: fontBold,
      color: rgb(0.06, 0.09, 0.16),
    });
    y -= 15;
    drawWrapped(sec.body, 9.8, fontRegular, rgb(0.2, 0.25, 0.33), 13.8);
    y -= 12;
  }

  // Dual Signature Block near bottom
  const sigY = Math.min(y - 14, 175);
  page.drawLine({
    start: { x: margin, y: sigY + 18 },
    end: { x: 612 - margin, y: sigY + 18 },
    thickness: 0.8,
    color: rgb(0.82, 0.86, 0.91),
  });

  page.drawText('IN WITNESS WHEREOF, the Parties execute this Agreement as of the Effective Date:', {
    x: margin,
    y: sigY + 4,
    size: 9.2,
    font: fontBold,
    color: rgb(0.12, 0.16, 0.24),
  });

  const colW = (maxWidth - 28) / 2;
  const col2X = margin + colW + 28;

  // Left Signer Box
  page.drawText(template.parties[0].toUpperCase(), { x: margin, y: sigY - 18, size: 8.5, font: fontBold, color: rgb(0.05, 0.58, 0.42) });
  page.drawLine({ start: { x: margin, y: sigY - 56 }, end: { x: margin + colW, y: sigY - 56 }, thickness: 1, color: rgb(0.45, 0.52, 0.62) });
  page.drawText('Signature', { x: margin, y: sigY - 68, size: 8.5, font: fontRegular, color: rgb(0.4, 0.46, 0.55) });
  page.drawText('Printed Name: ________________________', { x: margin, y: sigY - 86, size: 9, font: fontRegular, color: rgb(0.2, 0.25, 0.33) });
  page.drawText('Date: _______________________________', { x: margin, y: sigY - 102, size: 9, font: fontRegular, color: rgb(0.2, 0.25, 0.33) });

  // Right Signer Box
  page.drawText(template.parties[1].toUpperCase(), { x: col2X, y: sigY - 18, size: 8.5, font: fontBold, color: rgb(0.05, 0.58, 0.42) });
  page.drawLine({ start: { x: col2X, y: sigY - 56 }, end: { x: col2X + colW, y: sigY - 56 }, thickness: 1, color: rgb(0.45, 0.52, 0.62) });
  page.drawText('Signature', { x: col2X, y: sigY - 68, size: 8.5, font: fontRegular, color: rgb(0.4, 0.46, 0.55) });
  page.drawText('Printed Name: ________________________', { x: col2X, y: sigY - 86, size: 9, font: fontRegular, color: rgb(0.2, 0.25, 0.33) });
  page.drawText('Date: _______________________________', { x: col2X, y: sigY - 102, size: 9, font: fontRegular, color: rgb(0.2, 0.25, 0.33) });

  // Footer
  page.drawText('Generated 100% locally via ISA Secured PDF (isasecuredpdf.com) • General informational template; consult legal counsel if needed.', {
    x: margin,
    y: 28,
    size: 7.5,
    font: fontRegular,
    color: rgb(0.5, 0.56, 0.64),
  });

  return pdfDoc.save();
}
