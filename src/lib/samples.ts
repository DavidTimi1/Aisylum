export interface SyntheticSampleLetter {
  id: string;
  title: string;
  issuer: string;
  originalLanguage: string;
  originalLanguageLabel: string;
  badge: string;
  description: string;
  content: string;
}

export const SYNTHETIC_SAMPLE_LETTERS: SyntheticSampleLetter[] = [
  {
    id: "asylum-interview-en",
    title: "Asylum Protection Interview & Evidence Notice",
    issuer: "Office of Refugee & Protection Adjudications",
    originalLanguage: "en",
    originalLanguageLabel: "English",
    badge: "Asylum · 2 Deadlines",
    description:
      "Notice rescheduling a protection interview and requesting identity & residence verification documents.",
    content: `OFFICE OF REFUGEE AND PROTECTION ADJUDICATIONS
Regional Processing Center — Division IV
Notice Date: November 28, 2026

Case Number: A-094-882-310
Applicant: Amina Al-Hassan
Date of Birth: 14/05/1991
Address: 412 Oakridge Avenue, Apt 3B, Northgate
Contact Phone: +1 (555) 234-8910
Email: amina.hassan91@example.org

NOTICE OF MANDATORY PROTECTION INTERVIEW AND REQUEST FOR EVIDENCE

Dear Amina Al-Hassan,

Your application for international protection (Case Number: A-094-882-310) has been scheduled for a mandatory in-person substantive interview.

1. WRITTEN CONFIRMATION OF ATTENDANCE
You must confirm in writing that you will attend your interview and state whether you require an accredited Arabic interpreter by December 7, 2026. If we do not receive confirmation by December 7, 2026, an interpreter cannot be guaranteed.

2. SUBMISSION OF SUPPLEMENTAL IDENTITY AND RESIDENCE DOCUMENTS
Before your scheduled interview, you must submit clear copies of your current municipal residence registration, your temporary protection certificate, and any translated civil status records by December 14, 2026 at 17:00.

3. MANDATORY IN-PERSON INTERVIEW APPOINTMENT
You are required to appear in person at Hearing Room 204, Regional Processing Center, on December 21, 2026 at 09:30 AM. Failure to appear without a documented medical emergency may result in your application being deemed abandoned and referred for removal proceedings.

If you need to submit written confirmation or request a medical postponement, reply in writing referencing Case Number A-094-882-310 immediately.

Sincerely,
Case Adjudication Unit IV`,
  },
  {
    id: "municipal-housing-de",
    title: "Municipal Housing & Allowance Renewal (German)",
    issuer: "Amt für Wohnungswesen und Sozialleistungen",
    originalLanguage: "de",
    originalLanguageLabel: "Deutsch",
    badge: "Housing · German Letter",
    description:
      "Official German municipal notice requiring updated rent proof and residency verification to prevent benefit suspension.",
    content: `AMT FÜR WOHNUNGSWESEN UND SOZIALLEISTUNGEN
Bescheid-Datum: 28. November 2026

Aktenzeichen: AZ-2026-88412-B
Antragsteller: Tariq Mansour
Geburtsdatum: 03.09.1988
Anschrift: Berliner Straße 74, 10713 Berlin
Telefon: +49 152 9081442
E-Mail: t.mansour88@example.org

AUFFORDERUNG ZUR MITWIRKUNG GEMÄSS § 60 SGB I — UNTERKUNFTSKOSTEN

Sehr geehrter Herr Tariq Mansour,

zur weiteren Prüfung Ihres Anspruchs auf Übernahme der Unterkunfts- und Heizkosten unter dem Aktenzeichen AZ-2026-88412-B benötigen wir aktuelle Nachweise von Ihnen.

1. EINREICHUNG DER MIETBESCHEINIGUNG UND HEIZKOSTENABRECHNUNG
Bitte reichen Sie die ausgefüllte Mietbescheinigung Ihres Vermieters sowie die aktuelle Nebenkostenabrechnung bis spätestens 11. Dezember 2026 bei uns ein.

2. PERSÖNLICHE VORSPRACHE ZUR VERLÄNGERUNG DER AUFENTHALTSGESTATTUNG
Darüber hinaus müssen Sie bis zum 18. Dezember 2026 eine Kopie Ihrer verlängerten Aufenthaltsgestattung vorlegen oder schriftlich mitteilen, wann Ihr Termin bei der Ausländerbehörde stattfindet.

Wichtiger Hinweis: Sollten die genannten Unterlagen nicht bis zum 11. Dezember 2026 vorliegen, können die Leistungen für Ihre Unterkunft ab dem kommenden Monat vorläufig eingestellt werden.

Mit freundlichen Grüßen
Sachbearbeitung Leistungsabteilung II`,
  },
  {
    id: "medical-coverage-fr",
    title: "Healthcare Coverage Continuation Notice (French)",
    issuer: "Caisse Primaire d'Assurance Maladie",
    originalLanguage: "fr",
    originalLanguageLabel: "Français",
    badge: "Healthcare · French Letter",
    description:
      "French health insurance notice requesting a signed household declaration and proof of address before coverage expires.",
    content: `CAISSE PRIMAIRE D'ASSURANCE MALADIE — SERVICE SOLIDARITÉ
Date du courrier : 28 novembre 2026

N° Dossier : CAF-992014-X
Destinataire : Mariam Diallo
Date de naissance : 22/11/1994
Adresse : 18 Rue de la République, 69002 Lyon
Téléphone : +33 6 44 58 19 20
Email : mariam.diallo94@example.org

OBJET : RENOUVELLEMENT DE VOTRE PROTECTION MALADIE COMPLÉMENTAIRE

Madame, Monsieur Mariam Diallo,

Votre droit à la protection maladie complémentaire enregistré sous le dossier CAF-992014-X arrive à échéance prochainement. Afin d'éviter toute interruption de votre prise en charge médicale, vous devez accomplir les démarches suivantes :

1. ENVOI DE L'ATTESTATION DE DOMICILE ET DE COMPOSITION DU FOYER
Vous devez nous transmettre un justificatif de domicile récent ainsi que le formulaire de déclaration de ressources signé avant le 10 décembre 2026.

2. ENTRETIEN DE VÉRIFICATION OU RÉPONSE ÉCRITE
Si votre situation familiale a changé, vous devez nous envoyer une déclaration écrite mentionnant votre numéro de dossier CAF-992014-X au plus tard le 16 décembre 2026.

Sans réponse de votre part avant le 10 décembre 2026, votre carte de tiers payant sera suspendue à compter du 1er janvier.

Cordialement,
Le Service Accès aux Soins`,
  },
];

