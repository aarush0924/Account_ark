import type {
  ItemType,
  NormalizedBackupPayload,
  ServiceId,
} from '../src/types/accountark.ts';

export interface RawNormalizedRecord {
  externalId: string;
  sourceService: ServiceId;
  itemType: ItemType;
  itemDate: string;
  isDemoData: boolean;
  payload: NormalizedBackupPayload;
}

export const DEMO_GOOGLE_PROFILE = {
  email: 'elena.vance.work@gmail.example',
  name: 'Elena Vance',
};

export function getDemoDataset(services?: ServiceId[]): RawNormalizedRecord[] {
  const allDemo: RawNormalizedRecord[] = [
    // GMAIL (Demo)
    {
      externalId: 'demo_gmail_01',
      sourceService: 'gmail',
      itemType: 'email',
      itemDate: '2026-11-18T14:22:00Z',
      isDemoData: true,
      payload: {
        title: 'Official Degree Audit & Electronic Transcript Confirmation',
        subtitle: 'registrar@pacifictech.edu.example',
        summary: 'Your Bachelor of Science degree audit in Distributed Systems is verified and archived.',
        body: 'Dear Elena Vance,\n\nYour final academic transcript (Student ID: PT-2026-8841) has been certified by the Office of the Registrar. Please retain this confirmation for graduate verification and employer background checks.\n\nReference PIN: 492018\nVerification Portal: registrar.pacifictech.edu.example',
        metadata: {
          from: 'registrar@pacifictech.edu.example',
          to: 'elena.vance.work@gmail.example',
          label: 'University',
          hasAttachments: true,
        },
        tags: ['university', 'transcript', 'important'],
      },
    },
    {
      externalId: 'demo_gmail_02',
      sourceService: 'gmail',
      itemType: 'email',
      itemDate: '2026-11-12T08:45:00Z',
      isDemoData: true,
      payload: {
        title: 'Flight Confirmation ANA NH107 — San Francisco to Tokyo Haneda',
        subtitle: 'reservations@ana-travel.example',
        summary: 'Booking Reference K9P4LM confirmed for Nov 28 departure. Seat 14A.',
        body: 'Passenger: Elena Vance\nFlight: NH107 (SFO -> HND)\nDeparture: Nov 28, 2026 11:20 AM PST\nArrival: Nov 29, 2026 3:35 PM JST\nHotel Check-in: Kyoto Higashiyama Ryokan (Confirmation #RYK-88219)\nReceipt Total: $1,420.00 paid via card 4532-8810-9921-4242.',
        metadata: {
          from: 'reservations@ana-travel.example',
          to: 'elena.vance.work@gmail.example',
          label: 'Travel',
          bookingRef: 'K9P4LM',
        },
        tags: ['travel', 'flight', 'receipt'],
      },
    },
    {
      externalId: 'demo_gmail_03',
      sourceService: 'gmail',
      itemType: 'email',
      itemDate: '2026-11-04T19:10:00Z',
      isDemoData: true,
      payload: {
        title: 'Staging Environment Credentials & Webhook Integration Note',
        subtitle: 'devops-alerts@northstar-labs.example',
        summary: 'Temporary staging deployment notes and sandbox API configuration for Capstone Demo.',
        body: 'Hi Elena,\n\nHere are the sandbox configuration details for tomorrow’s architecture review:\n- Sandbox API Key: sk-proj9821DemoKey4819Xyz9a4f\n- Staging Admin Password: password=Northstar!2026Vault\n- Tax Filing Reference SSN: 123-45-6789 (placeholder test fixture)\n\nRotate these immediately after the demo review.',
        metadata: {
          from: 'devops-alerts@northstar-labs.example',
          to: 'elena.vance.work@gmail.example',
          label: 'Work',
        },
        tags: ['credentials', 'engineering', 'sensitive'],
      },
    },
    {
      externalId: 'demo_gmail_04',
      sourceService: 'gmail',
      itemType: 'email',
      itemDate: '2026-10-29T16:05:00Z',
      isDemoData: true,
      payload: {
        title: 'Annual Cloud Storage & Domain Renewal Receipt (#INV-7402)',
        subtitle: 'billing@cloudregistry.example',
        summary: 'Auto-renewal processed for elenavance.dev ($18.00/yr) and object storage.',
        body: 'Thank you for renewing elenavance.dev for 12 months. Invoice #INV-7402 has been settled. Next renewal date: Oct 29, 2027.',
        metadata: {
          from: 'billing@cloudregistry.example',
          to: 'elena.vance.work@gmail.example',
          label: 'Subscriptions',
          amount: '$18.00',
        },
        tags: ['subscription', 'domain', 'billing'],
      },
    },
    {
      externalId: 'demo_gmail_05',
      sourceService: 'gmail',
      itemType: 'email',
      itemDate: '2026-10-15T11:30:00Z',
      isDemoData: true,
      payload: {
        title: 'Re: Thesis Committee Feedback — Chapter 4 Consensus Protocols',
        subtitle: 'm.chen@pacifictech.edu.example',
        summary: 'Dr. Marcus Chen approved Section 4.2 benchmarks and requested one latency figure.',
        body: 'Elena — great clarity on the Raft vs Paxos recovery analysis. Add the p99 failover graph before Friday’s final PDF submission.',
        metadata: {
          from: 'm.chen@pacifictech.edu.example',
          to: 'elena.vance.work@gmail.example',
          label: 'University',
        },
        tags: ['university', 'thesis', 'research'],
      },
    },

    // DRIVE (Demo)
    {
      externalId: 'demo_drive_01',
      sourceService: 'drive',
      itemType: 'file',
      itemDate: '2026-11-20T10:14:00Z',
      isDemoData: true,
      payload: {
        title: 'Capstone_Distributed_Storage_Spec.pdf',
        subtitle: 'application/pdf · 2.4 MB',
        summary: 'Final 28-page architecture specification for encrypted multi-region object vaults.',
        body: 'Google Drive Document Metadata\nPath: /University/Senior Capstone/Capstone_Distributed_Storage_Spec.pdf\nLast Modified: Nov 20, 2026\nOwner: elena.vance.work@gmail.example\nSharing: Private',
        metadata: {
          mimeType: 'application/pdf',
          folder: '/University/Senior Capstone',
          displaySize: '2.4 MB',
        },
        tags: ['pdf', 'architecture', 'university'],
      },
    },
    {
      externalId: 'demo_drive_02',
      sourceService: 'drive',
      itemType: 'file',
      itemDate: '2026-11-08T17:40:00Z',
      isDemoData: true,
      payload: {
        title: '2026_Freelance_Expenses_Ledger.xlsx',
        subtitle: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet · 480 KB',
        summary: 'Quarterly consulting invoices, equipment receipts, and deductible travel totals.',
        body: 'Google Drive Spreadsheet Metadata\nPath: /Finance/2026/2026_Freelance_Expenses_Ledger.xlsx\nSheets: Invoices, Deductions, Quarterly Summary\nLast Modified: Nov 8, 2026',
        metadata: {
          mimeType: 'application/vnd.ms-excel',
          folder: '/Finance/2026',
          displaySize: '480 KB',
        },
        tags: ['finance', 'spreadsheet', 'tax'],
      },
    },
    {
      externalId: 'demo_drive_03',
      sourceService: 'drive',
      itemType: 'file',
      itemDate: '2026-11-01T09:15:00Z',
      isDemoData: true,
      payload: {
        title: 'Kyoto_Autumn_Itinerary_2026.gdoc',
        subtitle: 'application/vnd.google-apps.document · 128 KB',
        summary: 'Day-by-day rail passes, museum timed entries, and ryokan emergency contacts.',
        body: 'Google Docs Metadata\nPath: /Travel/Japan 2026/Kyoto_Autumn_Itinerary_2026.gdoc\nIncludes JR Pass reservation codes, Arashiyama dawn walk route, and Kyoto station locker notes.',
        metadata: {
          mimeType: 'application/vnd.google-apps.document',
          folder: '/Travel/Japan 2026',
          displaySize: '128 KB',
        },
        tags: ['travel', 'itinerary', 'japan'],
      },
    },
    {
      externalId: 'demo_drive_04',
      sourceService: 'drive',
      itemType: 'file',
      itemDate: '2026-10-19T13:50:00Z',
      isDemoData: true,
      payload: {
        title: 'Apartment_Lease_Agreement_Signed_2026.pdf',
        subtitle: 'application/pdf · 1.8 MB',
        summary: 'Executed 12-month residential lease and security deposit receipt.',
        body: 'Google Drive Document Metadata\nPath: /Legal & Housing/Apartment_Lease_Agreement_Signed_2026.pdf\nLease Term: Sep 1, 2026 – Aug 31, 2027\nSecurity Deposit: $2,400',
        metadata: {
          mimeType: 'application/pdf',
          folder: '/Legal & Housing',
          displaySize: '1.8 MB',
        },
        tags: ['lease', 'legal', 'housing'],
      },
    },

    // CONTACTS (Demo)
    {
      externalId: 'demo_contact_01',
      sourceService: 'contacts',
      itemType: 'contact',
      itemDate: '2026-10-02T12:00:00Z',
      isDemoData: true,
      payload: {
        title: 'Dr. Marcus Chen',
        subtitle: 'Associate Professor · Pacific Tech',
        summary: 'm.chen@pacifictech.edu.example · +1 (415) 555-0142',
        body: 'Full Name: Dr. Marcus Chen\nOrganization: Pacific Institute of Technology — Systems Lab\nEmail: m.chen@pacifictech.edu.example\nPhone: +1 (415) 555-0142\nNotes: Thesis advisor & reference contact',
        metadata: {
          email: 'm.chen@pacifictech.edu.example',
          phone: '+1 (415) 555-0142',
          organization: 'Pacific Institute of Technology',
        },
        tags: ['faculty', 'reference', 'university'],
      },
    },
    {
      externalId: 'demo_contact_02',
      sourceService: 'contacts',
      itemType: 'contact',
      itemDate: '2026-09-21T15:30:00Z',
      isDemoData: true,
      payload: {
        title: 'Priya Nair',
        subtitle: 'Staff Security Engineer · Northstar Labs',
        summary: 'priya.nair@northstar-labs.example · +1 (650) 555-0198',
        body: 'Full Name: Priya Nair\nOrganization: Northstar Labs\nEmail: priya.nair@northstar-labs.example\nPhone: +1 (650) 555-0198\nNotes: Hackathon teammate & mentor',
        metadata: {
          email: 'priya.nair@northstar-labs.example',
          phone: '+1 (650) 555-0198',
          organization: 'Northstar Labs',
        },
        tags: ['engineering', 'colleague'],
      },
    },
    {
      externalId: 'demo_contact_03',
      sourceService: 'contacts',
      itemType: 'contact',
      itemDate: '2026-09-10T09:10:00Z',
      isDemoData: true,
      payload: {
        title: "Liam O'Connor",
        subtitle: 'Product Designer · Studio Meridian',
        summary: 'liam@studiomeridian.example · +1 (212) 555-0174',
        body: "Full Name: Liam O'Connor\nOrganization: Studio Meridian\nEmail: liam@studiomeridian.example\nPhone: +1 (212) 555-0174\nNotes: Collaborated on design systems",
        metadata: {
          email: 'liam@studiomeridian.example',
          phone: '+1 (212) 555-0174',
          organization: 'Studio Meridian',
        },
        tags: ['design', 'friend'],
      },
    },
    {
      externalId: 'demo_contact_04',
      sourceService: 'contacts',
      itemType: 'contact',
      itemDate: '2026-08-18T11:45:00Z',
      isDemoData: true,
      payload: {
        title: 'Sofia Lindqvist',
        subtitle: 'Emergency Contact · Family',
        summary: 'sofia.lindqvist@nordicmail.example · +1 (415) 555-0116',
        body: 'Full Name: Sofia Lindqvist\nRelationship: Sister / Emergency Contact\nEmail: sofia.lindqvist@nordicmail.example\nPhone: +1 (415) 555-0116',
        metadata: {
          email: 'sofia.lindqvist@nordicmail.example',
          phone: '+1 (415) 555-0116',
          organization: 'Family',
        },
        tags: ['family', 'emergency'],
      },
    },

    // CALENDAR (Demo)
    {
      externalId: 'demo_cal_01',
      sourceService: 'calendar',
      itemType: 'event',
      itemDate: '2026-12-14T10:00:00Z',
      isDemoData: true,
      payload: {
        title: 'Final Thesis Defense — Distributed Vault Consensus',
        subtitle: 'Dec 14, 2026 · 10:00 AM – 11:30 AM PST',
        summary: 'Gates Hall Room 304 · Attendees: Dr. Marcus Chen, Prof. R. Alvarez',
        body: 'Calendar Event\nTitle: Final Thesis Defense — Distributed Vault Consensus\nWhen: Dec 14, 2026, 10:00 AM – 11:30 AM\nLocation: Gates Hall 304\nNotes: Bring printed slides and benchmark appendix.',
        metadata: {
          location: 'Gates Hall 304',
          calendarName: 'Academic',
          attendeesCount: 3,
        },
        tags: ['university', 'defense', 'important'],
      },
    },
    {
      externalId: 'demo_cal_02',
      sourceService: 'calendar',
      itemType: 'event',
      itemDate: '2026-11-28T11:20:00Z',
      isDemoData: true,
      payload: {
        title: 'ANA Flight NH107 Departure (SFO -> HND)',
        subtitle: 'Nov 28, 2026 · 11:20 AM PST',
        summary: 'San Francisco International Terminal I · Booking K9P4LM',
        body: 'Calendar Event\nTitle: ANA Flight NH107 Departure\nTerminal: SFO International\nCheck-in opens 3 hours prior. Passport & e-ticket stored in Drive.',
        metadata: {
          location: 'San Francisco International Airport (SFO)',
          calendarName: 'Travel',
          attendeesCount: 1,
        },
        tags: ['travel', 'flight'],
      },
    },
    {
      externalId: 'demo_cal_03',
      sourceService: 'calendar',
      itemType: 'event',
      itemDate: '2026-12-22T14:30:00Z',
      isDemoData: true,
      payload: {
        title: 'Annual Preventative Medical Checkup',
        subtitle: 'Dec 22, 2026 · 2:30 PM – 3:15 PM PST',
        summary: 'Bayview Medical Clinic · Suite 210',
        body: 'Calendar Event\nTitle: Annual Preventative Medical Checkup\nLocation: Bayview Medical Clinic, Suite 210\nReminder: Bring insurance card.',
        metadata: {
          location: 'Bayview Medical Clinic',
          calendarName: 'Personal',
          attendeesCount: 1,
        },
        tags: ['health', 'personal'],
      },
    },

    // PHOTOS (Simulated Demo Connector)
    {
      externalId: 'demo_photo_01',
      sourceService: 'photos',
      itemType: 'photo',
      itemDate: '2026-10-24T17:12:00Z',
      isDemoData: true,
      payload: {
        title: 'Autumn Courtyard — Pacific Tech Campus',
        subtitle: '4032 × 3024 · JPEG · 4.2 MB',
        summary: 'Album: University Years · Taken on Leica Q3',
        body: 'Simulated Google Photos Backup Record\nFilename: IMG_4821_Campus_Autumn.jpg\nAlbum: University Years\nLocation: Pacific Tech Quad',
        metadata: {
          album: 'University Years',
          camera: 'Leica Q3',
          resolution: '4032x3024',
        },
        imageUrl: '/src/assets/images/demo_photo_graduation_1796793228025.jpg',
        tags: ['university', 'campus', 'autumn'],
      },
    },
    {
      externalId: 'demo_photo_02',
      sourceService: 'photos',
      itemType: 'photo',
      itemDate: '2026-11-30T06:48:00Z',
      isDemoData: true,
      payload: {
        title: 'Arashiyama Bamboo Grove at Dawn',
        subtitle: '4032 × 3024 · JPEG · 5.1 MB',
        summary: 'Album: Kyoto 2026 · Sunrise walk before crowds arrived',
        body: 'Simulated Google Photos Backup Record\nFilename: IMG_5104_Kyoto_Bamboo.jpg\nAlbum: Kyoto 2026\nLocation: Ukyo Ward, Kyoto',
        metadata: {
          album: 'Kyoto 2026',
          camera: 'Leica Q3',
          resolution: '4032x3024',
        },
        imageUrl: '/src/assets/images/demo_photo_kyoto_1796793227679.jpg',
        tags: ['travel', 'kyoto', 'japan'],
      },
    },
    {
      externalId: 'demo_photo_03',
      sourceService: 'photos',
      itemType: 'photo',
      itemDate: '2026-11-10T15:20:00Z',
      isDemoData: true,
      payload: {
        title: 'Capstone Prototype Workbench & Notes',
        subtitle: '4032 × 3024 · JPEG · 3.6 MB',
        summary: 'Album: Engineering Projects · Architecture sketches and test rig',
        body: 'Simulated Google Photos Backup Record\nFilename: IMG_4992_Workbench.jpg\nAlbum: Engineering Projects',
        metadata: {
          album: 'Engineering Projects',
          camera: 'iPhone 16 Pro',
          resolution: '4032x3024',
        },
        imageUrl: '/src/assets/images/demo_photo_hackathon_1796793228394.jpg',
        tags: ['engineering', 'workspace'],
      },
    },
    {
      externalId: 'demo_photo_04',
      sourceService: 'photos',
      itemType: 'photo',
      itemDate: '2026-08-14T19:05:00Z',
      isDemoData: true,
      payload: {
        title: 'Alpine Lake Reflection at Golden Hour',
        subtitle: '4032 × 3024 · JPEG · 4.8 MB',
        summary: 'Album: Summer Backpacking · High Sierra Ridge',
        body: 'Simulated Google Photos Backup Record\nFilename: IMG_4110_Alpine_Ridge.jpg\nAlbum: Summer Backpacking',
        metadata: {
          album: 'Summer Backpacking',
          camera: 'Leica Q3',
          resolution: '4032x3024',
        },
        imageUrl: '/src/assets/images/demo_photo_alpine_1796793229042.jpg',
        tags: ['hiking', 'mountains', 'travel'],
      },
    },

    // YOUTUBE (Simulated Demo Connector)
    {
      externalId: 'demo_yt_01',
      sourceService: 'youtube',
      itemType: 'video',
      itemDate: '2026-11-16T21:00:00Z',
      isDemoData: true,
      payload: {
        title: 'Designing Zero-Knowledge Encrypted Storage Systems',
        subtitle: 'Saved Playlist: Systems Architecture · 48m 12s',
        summary: 'Conference keynote archived in "Research & Cryptography" playlist.',
        body: 'Simulated YouTube Archive Item\nChannel: USENIX Systems Archive\nPlaylist: Research & Cryptography\nWatch Progress: 100%',
        metadata: {
          channel: 'USENIX Systems Archive',
          playlist: 'Research & Cryptography',
          duration: '48:12',
        },
        tags: ['cryptography', 'systems', 'playlist'],
      },
    },
    {
      externalId: 'demo_yt_02',
      sourceService: 'youtube',
      itemType: 'video',
      itemDate: '2026-10-27T20:15:00Z',
      isDemoData: true,
      payload: {
        title: 'Kyoto Rail & Regional Transit Guide for First-Time Travelers',
        subtitle: 'Saved Playlist: Japan Trip 2026 · 19m 04s',
        summary: 'ICOCA card tips and Shinkansen luggage reservation guide.',
        body: 'Simulated YouTube Archive Item\nChannel: Transit Field Notes\nPlaylist: Japan Trip 2026',
        metadata: {
          channel: 'Transit Field Notes',
          playlist: 'Japan Trip 2026',
          duration: '19:04',
        },
        tags: ['travel', 'japan'],
      },
    },

    // MAPS (Simulated Demo Connector)
    {
      externalId: 'demo_maps_01',
      sourceService: 'maps',
      itemType: 'location',
      itemDate: '2026-11-30T08:10:00Z',
      isDemoData: true,
      payload: {
        title: 'Saved List: Kyoto Architecture & Coffee Spots (14 places)',
        subtitle: 'Kyoto Prefecture, Japan · 35.0116° N, 135.7681° E',
        summary: 'Curated pins including Higashiyama Ryokan, Kamo River walk, and Uji tea houses.',
        body: 'Simulated Google Maps Saved Places\nList: Kyoto Architecture & Coffee\nPlaces: 14 pinned locations\nCoordinates: 35.0116, 135.7681',
        metadata: {
          listName: 'Kyoto Architecture & Coffee',
          pinCount: 14,
          region: 'Kyoto, Japan',
        },
        tags: ['travel', 'maps', 'saved-places'],
      },
    },
    {
      externalId: 'demo_maps_02',
      sourceService: 'maps',
      itemType: 'location',
      itemDate: '2026-08-14T14:30:00Z',
      isDemoData: true,
      payload: {
        title: 'High Sierra Trailhead & Camp Waypoint',
        subtitle: 'Inyo National Forest · 37.2314° N, 118.6152° W',
        summary: 'Offline trailhead parking pin and elevation checkpoint (10,420 ft).',
        body: 'Simulated Google Maps Waypoint\nLabel: Piute Pass Trailhead\nElevation: 10,420 ft\nNotes: Bear locker on north side of lot.',
        metadata: {
          listName: 'Backcountry Trailheads',
          pinCount: 6,
          region: 'California, USA',
        },
        tags: ['hiking', 'trailhead', 'maps'],
      },
    },

    // CHROME (Simulated Demo Connector)
    {
      externalId: 'demo_chrome_01',
      sourceService: 'chrome',
      itemType: 'bookmark',
      itemDate: '2026-11-15T18:00:00Z',
      isDemoData: true,
      payload: {
        title: 'NIST SP 800-38D — AES-GCM Cryptographic Standard',
        subtitle: 'Folder: Security Engineering · csrc.nist.gov',
        summary: 'Official specification for Galois/Counter Mode authenticated encryption.',
        body: 'Simulated Chrome Bookmark\nFolder: Bookmarks Bar / Security Engineering\nURL: https://csrc.nist.gov/publications/detail/sp/800-38d/final',
        metadata: {
          folder: 'Security Engineering',
          domain: 'csrc.nist.gov',
        },
        sourceUrl: 'https://csrc.nist.gov/publications/detail/sp/800-38d/final',
        tags: ['security', 'reference', 'bookmark'],
      },
    },
    {
      externalId: 'demo_chrome_02',
      sourceService: 'chrome',
      itemType: 'bookmark',
      itemDate: '2026-10-30T12:25:00Z',
      isDemoData: true,
      payload: {
        title: 'Pacific Tech Alumni & Transcript Portal',
        subtitle: 'Folder: University · alumni.pacifictech.edu.example',
        summary: 'Direct portal link for alumni records and official diploma verification.',
        body: 'Simulated Chrome Bookmark\nFolder: Bookmarks Bar / University\nURL: https://alumni.pacifictech.edu.example',
        metadata: {
          folder: 'University',
          domain: 'alumni.pacifictech.edu.example',
        },
        sourceUrl: 'https://alumni.pacifictech.edu.example',
        tags: ['university', 'portal'],
      },
    },
    {
      externalId: 'demo_chrome_03',
      sourceService: 'chrome',
      itemType: 'bookmark',
      itemDate: '2026-10-12T09:40:00Z',
      isDemoData: true,
      payload: {
        title: 'U.S. Passport Renewal Online Status Tracker',
        subtitle: 'Folder: Personal Documents · travel.state.gov',
        summary: 'Bookmarked travel document status portal.',
        body: 'Simulated Chrome Bookmark\nFolder: Bookmarks Bar / Personal Documents\nURL: https://travel.state.gov',
        metadata: {
          folder: 'Personal Documents',
          domain: 'travel.state.gov',
        },
        sourceUrl: 'https://travel.state.gov',
        tags: ['travel', 'documents'],
      },
    },
  ];

  if (!services || services.length === 0) {
    return allDemo;
  }
  const set = new Set(services);
  return allDemo.filter((item) => set.has(item.sourceService));
}
