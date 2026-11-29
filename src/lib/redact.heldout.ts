/**
 * Held-out evaluation letters for the redactor.
 *
 * These letters are NOT used to design the detectors in redact-core.ts or
 * lexicon.ts. They exist only to check that masking generalises to formats,
 * languages and layouts the engine was not written around.
 *
 * mustMask: personal values that must not survive masking.
 * mustKeep: deadlines, organisations, and instructions that must stay readable.
 */
export interface HeldOutLetter {
  id: string;
  language: string;
  text: string;
  mustMask: string[];
  mustKeep: string[];
}

export const HELD_OUT_LETTERS: HeldOutLetter[] = [
  {
    id: "uk-prose-support",
    language: "en",
    text: `UK VISAS AND IMMIGRATION
Asylum Support Team, PO Box 7000, Croydon

Our reference: GWF047582913
Date: 2 December 2026

Ms Oluwaseun Adebayo-Clarke
Flat 4, 27 Marlow Street
Leeds LS1 4AP

Dear Ms Adebayo-Clarke,

We are writing about your asylum support application. You were born on 9 August 1994 and you told us you live with your daughter Temilade.

Your support will stop on 18 January 2027 unless you send us your new tenancy agreement and a recent bank statement. You can call us on 0113 496 0123 or email asylumsupport.team@example.gov.uk before 8 January 2027.

If you do not reply by that date we will assume your circumstances have not changed.

Yours sincerely,
Asylum Support Team`,
    mustMask: [
      "GWF047582913",
      "Oluwaseun",
      "Adebayo-Clarke",
      "27 Marlow Street",
      "LS1 4AP",
      "9 August 1994",
      "Temilade",
      "0113 496 0123",
      "asylumsupport.team@example.gov.uk",
    ],
    mustKeep: [
      "18 January 2027",
      "8 January 2027",
      "UK VISAS AND IMMIGRATION",
      "tenancy agreement",
    ],
  },
  {
    id: "es-extranjeria",
    language: "es",
    text: `MINISTERIO DE INCLUSIÓN, SEGURIDAD SOCIAL Y MIGRACIONES
Oficina de Extranjería de Madrid

Madrid, 1 de diciembre de 2026

Sra. Lucía Fernández Ortega
Calle de Alcalá 112, 3º B
28009 Madrid

NIE: Y-1234567-X
Teléfono: 612 345 678

Estimada Sra. Fernández:

Le comunicamos que su solicitud de protección internacional ha sido admitida a trámite. Nació el 3 de marzo de 1987 en Alepo.

Debe presentar su certificado de empadronamiento antes del 15 de diciembre de 2026 y acudir a la entrevista el 12 de enero de 2027 a las 10:00.

Atentamente,
La Subdirección General de Protección Internacional`,
    mustMask: [
      "Lucía",
      "Fernández",
      "Ortega",
      "Calle de Alcalá 112",
      "28009 Madrid",
      "Y-1234567-X",
      "612 345 678",
      "3 de marzo de 1987",
    ],
    mustKeep: [
      "15 de diciembre de 2026",
      "12 de enero de 2027",
      "certificado de empadronamiento",
      "Oficina de Extranjería de Madrid",
    ],
  },
  {
    id: "pl-urzad",
    language: "pl",
    text: `URZĄD DO SPRAW CUDZOZIEMCÓW
Departament Postępowań Uchodźczych

Warszawa, 1 grudnia 2026 r.

Imię i nazwisko: Katarzyna Wiśniewska
PESEL: 92041512345
Adres: ul. Długa 15/7, 80-827 Gdańsk
Telefon: +48 501 234 567

Zawiadomienie

Informujemy, że rozmowa w sprawie Pani wniosku odbędzie się dnia 20 stycznia 2027 r. o godz. 9:00. Do dnia 10 stycznia 2027 r. należy dostarczyć aktualny adres zamieszkania oraz zaświadczenie o zameldowaniu. Brak odpowiedzi może skutkować umorzeniem postępowania.`,
    mustMask: [
      "Katarzyna",
      "Wiśniewska",
      "92041512345",
      "Długa 15/7",
      "80-827",
      "+48 501 234 567",
    ],
    mustKeep: [
      "20 stycznia 2027",
      "10 stycznia 2027",
      "URZĄD DO SPRAW CUDZOZIEMCÓW",
      "zaświadczenie o zameldowaniu",
    ],
  },
  {
    id: "de-jobcenter-block",
    language: "de",
    text: `Jobcenter Berlin Mitte
Sozialleistungen — Eingangszone 2

Herrn
Dmitri Volkov
Goethestraße 12
10115 Berlin

Berlin, den 1. Dezember 2026

Kundennummer 123A456789
Bedarfsgemeinschaft 12345BG0001234

Sehr geehrter Herr Volkov,

wir haben Ihren Antrag auf Weiterbewilligung von Leistungen erhalten. Bitte legen Sie bis zum 20. Dezember 2026 Ihren aktuellen Mietvertrag vor. Zu einem persönlichen Gespräch laden wir Sie für den 8. Januar 2027 um 10:30 Uhr ein. Ihre Ansprechpartnerin Frau Petra Lindner erreichen Sie unter 030 555 7788.`,
    mustMask: [
      "Dmitri",
      "Volkov",
      "Goethestraße 12",
      "10115 Berlin",
      "123A456789",
      "12345BG0001234",
      "Petra Lindner",
      "030 555 7788",
    ],
    mustKeep: [
      "20. Dezember 2026",
      "8. Januar 2027",
      "Jobcenter Berlin Mitte",
      "Mietvertrag",
    ],
  },
  {
    id: "no-personal-data-notice",
    language: "en",
    text: `CITY HOUSING OFFICE
Notice of Office Closure

The City Housing Office will be closed from 24 December 2026 until 4 January 2027. During this time, urgent repairs can be reported through the Emergency Repairs Line. Applications received before 20 December 2026 will be processed by 15 January 2027. Thank you for your patience.`,
    mustMask: [],
    mustKeep: [
      "CITY HOUSING OFFICE",
      "24 December 2026",
      "4 January 2027",
      "Emergency Repairs Line",
      "15 January 2027",
    ],
  },
];

