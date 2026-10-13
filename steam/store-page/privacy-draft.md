# Privacy notice draft — code for music / MusiCo-3

**Owner instructions — remove this paragraph before publication:** complete all
`[[REPLACE]]` entries and review the selected support/hosting providers and actual
data flows. This describes the current local desktop app, not future online
features. It is not a completed GDPR assessment or legal certification. Provide
the controller, contact, purposes/bases, recipients/transfers, retention and
applicable rights for any personal data you actually process. Guidance derives
from [GDPR Articles 12–13](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32016R0679).

## English draft

Effective date: [[REPLACE]]
Responsible publisher/data controller: [[REPLACE]]
Postal address: [[REPLACE]]
Privacy contact: [[REPLACE]]

### Local projects and settings

The desktop app stores projects, recovery drafts, settings, personal snippets
and sample-source metadata on your device. On Windows the app profile is normally
under `%APPDATA%/MusiCo-3`. Saved JSON/audio exports go to the locations you choose.
The application includes no publisher-operated project account, cloud-sync
service, usage analytics or automatic error-report upload in the current build.
Uninstalling the executable may leave its local profile; export your work before
deleting profile data. Cache and OS diagnostic data may be managed separately.

Recordings capture the app's audio output locally. This feature does not request
microphone input. Unexported recording buffers are not permanent saved projects.
Output-device enumeration/selection and optional installed-font access can be
handled by system permissions. This build has no publisher endpoint to receive
device/font lists. Operating-system and Steam services have their own behavior.

### Optional Steam Cloud profiles

An optional desktop Cloud profile stores saved projects/code, settings, snippets,
sample-source metadata, piano-roll sketches and Discoveries in JSON files scoped
to the public SteamID64 selected by the user. This selects a local profile; it
is not Steam authentication. Valve may synchronize those files when Auto-Cloud
is configured and enabled. The app has no publisher-operated synchronization
server. Exported recordings, audio caches and unsaved-workspace recovery are
excluded from these Cloud collections. Steam transport remains unverified;
review Valve's privacy information and the actual configured data flows before
publishing this notice.

### Network requests and external services

Strudel initialization attempts to download its default drum sample map, even
before you play a drum pattern. When you play external samples, inspect a user
source or execute code containing network requests, the app may contact GitHub,
sample hosts or destinations specified in that code. Those services can receive
your IP address and request details and apply their own privacy policies. Some
providers may process data outside your country. The bundled piano and synths
do not require remote audio files; the app is not a network-isolation tool.

The publisher's selected hosting/support providers and any applicable transfer
arrangements are: [[REPLACE]]. Complete this based on the providers actually used;
do not assume the publisher controls independently selected sample hosts.

Installing/updating through Steam is handled by Valve under its own privacy
terms. Following an external documentation or source link contacts that website.
The optional Sonic Pi bridge uses local loopback communication and runs a local
runtime. User Ruby can access files/programs and may make its own network requests;
only run code you trust.

### Support and information you choose to share

Steam handles Playtest registration and access under Valve's privacy terms.
This app includes no publisher-run beta application form. Public Community Hub
posts can be read by others. If the publisher later exports tester information,
adds a survey or introduces telemetry, update this notice to describe that actual
processing before doing so.

If you contact support, the publisher may receive your contact details, message,
attachments and any diagnostics you choose to include. Support method: [[REPLACE]].
Purpose: answer questions and investigate reported problems. Applicable lawful
basis and, where relevant, legitimate interest: [[REPLACE]]. Recipients/service
providers: [[REPLACE]]. Retention period or criteria: [[REPLACE]].
Support details are voluntary; without enough diagnostic information we may be
unable to investigate a report. Public GitHub issues are visible to other people;
use them only for information you intend to make public. Do not post credentials
or sensitive data. A private-support/privacy request channel is: [[REPLACE]].

### Rights and contact

Where applicable, you may request access, correction, erasure, restriction or
portability of personal data the publisher holds, and object to processing on
the relevant grounds. Consent-based processing can be withdrawn where applicable.
These rights depend on the legal basis and relevant law; they do not mean the
publisher can erase independently held Valve/GitHub/sample-host records.
Contact: [[REPLACE]]. You may complain to a competent data-protection authority;
the authority relevant to the publisher is: [[REPLACE]].
The current build does not implement publisher-operated automated decisions or
profiling. If future versions introduce accounts, telemetry, uploads or AI
services, reassess and update this notice before enabling them.

## Deutscher Entwurf

Stand: [[REPLACE]]
Verantwortlicher/Herausgeber: [[REPLACE]]
Postanschrift: [[REPLACE]]
Datenschutzkontakt: [[REPLACE]]

### Lokale Speicherung

Die Desktop-App speichert Projekte, Wiederherstellungsentwürfe, Einstellungen,
Snippets und Sample-Quellen auf deinem Gerät. Unter Windows liegt das Profil
normalerweise in `%APPDATA%/MusiCo-3`. Exportdateien liegen an den von dir gewählten
Orten. Die aktuelle App enthält kein vom Herausgeber betriebenes Projektkonto,
Cloud-Sync, Nutzungsanalyse oder automatischen Fehlerbericht-Upload.
Bei der Deinstallation kann das Profil erhalten bleiben. Sichere deine Arbeit
vor dem Löschen. Cache und Betriebssystemdiagnosen können separat bestehen.

Die Aufnahmefunktion erfasst lokal die App-Ausgabe und fordert keinen
Mikrofoneingang an. Nicht exportierte Aufnahmen sind keine dauerhaft gespeicherten
Projekte. Audioausgangs- und Schriftartenzugriff können Systemberechtigungen
verwenden. Für diese Listen gibt es in dieser Version keinen Herausgeber-Endpunkt.

### Optionale Steam-Cloud-Profile

Ein optionales Desktop-Cloud-Profil speichert Projekte/Code, Einstellungen,
Snippets, Sample-Quellen-Metadaten, Piano-Roll-Skizzen und Discoveries in JSON-
Dateien unter der ausgewählten öffentlichen SteamID64. Das wählt ein lokales
Profil aus und ist keine Steam-Anmeldung. Valve kann diese Dateien bei
konfigurierter und aktivierter Auto-Cloud synchronisieren. Es gibt keinen vom
Herausgeber betriebenen Synchronisierungsserver. Exportierte Aufnahmen,
Audio-Caches und die Wiederherstellung ungespeicherter Tabs sind ausgeschlossen.
Steam-Übertragungen sind noch nicht abgenommen; prüfe Valves Datenschutzhinweise
und die tatsächlichen Datenflüsse vor Veröffentlichung dieses Entwurfs.

### Netzwerk und andere Dienste

Beim Strudel-Start wird versucht, eine externe Drum-Sample-Liste herunterzuladen,
auch vor der Drum-Wiedergabe. Externe Samples, Quellenprüfung und Code mit
Netzwerkzugriff können GitHub, Sample-Anbieter oder andere im Code angegebene
Ziele kontaktieren. Diese Anbieter können IP-Adresse und Anfragedaten erhalten;
es gelten ihre Datenschutzregelungen. Verarbeitung im Ausland ist möglich.
Klavier und Synths benötigen keine externen Audiodateien. Die App blockiert
Netzwerkzugriffe von Nutzer-Code nicht grundsätzlich.

Vom Herausgeber eingesetzte Hosting-/Supportanbieter und gegebenenfalls relevante
Übermittlungsregelungen: [[REPLACE]]. Steam-Installation und Updates verarbeitet
Valve nach eigenen Regeln. Externe Links kontaktieren die jeweilige Website.
Sonic Pi kommuniziert lokal, führt aber nativen Ruby-Code aus, der Dateien,
Programme und Netzwerk nutzen kann. Führe nur vertrauenswürdigen Code aus.

### Support

Playtest-Anmeldung und Zugang verarbeitet Steam nach Valves Datenschutzregeln.
Die App enthält kein eigenes Bewerbungsformular. Community-Hub-Beiträge können
öffentlich gelesen werden. Bei späteren Tester-Exporten, Umfragen oder Telemetrie
muss der Herausgeber die tatsächliche Verarbeitung zuvor ergänzen.

Beim Kontakt können Kontaktdaten, Nachricht, Anhänge und freiwillig geteilte
Diagnosen beim Herausgeber ankommen. Supportkanal: [[REPLACE]]. Zweck:
Anfragen beantworten und Probleme untersuchen. Rechtsgrundlage und gegebenenfalls
berechtigtes Interesse: [[REPLACE]]. Empfänger/Dienstleister: [[REPLACE]].
Speicherdauer oder Kriterien: [[REPLACE]]. Die Angaben sind freiwillig;
fehlende Informationen können eine Untersuchung verhindern.
GitHub-Issues sind öffentlich. Veröffentliche dort keine Passwörter oder
sensiblen Daten. Privater Kanal für Support/Datenschutz: [[REPLACE]].

### Deine Rechte

Soweit die gesetzlichen Voraussetzungen erfüllt sind, bestehen Rechte auf
Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und
Widerspruch sowie gegebenenfalls Widerruf einer Einwilligung. Kontakt:
[[REPLACE]]. Du kannst dich an eine zuständige Datenschutzaufsichtsbehörde
wenden; die für den Herausgeber relevante Behörde ist: [[REPLACE]].
Der Herausgeber kann damit nicht automatisch fremde Valve-/GitHub-/Sample-Host-
Daten löschen. Die aktuelle App enthält keine vom Herausgeber betriebenen
automatisierten Entscheidungen oder Profilbildung. Bei neuen Konten, Uploads,
Telemetrie oder KI-Diensten muss dieser Text vorher neu geprüft werden.
