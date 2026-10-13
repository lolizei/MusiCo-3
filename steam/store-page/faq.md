# Support FAQ — copy-ready answers

Use outside the store's About description where links are appropriate.
Support contact: [[REPLACE]]. Website/source: https://github.com/lolizei/MusiCo-3

## English

**Is this the full release?**
The main Steam app is intended to stay Coming Soon during testing. Beta requests
will appear in its Playtest section when enabled. Check the current page for
availability; the latest developer upload alone does not open signups.

**Do I need to know how to code?**
You can start with examples, preview snippets and create patterns with the piano
roll. You will learn small pieces of Strudel as you change your music. The guide
introduces notes, chords and scales. It is a creative tool, not an automatic
song-to-code converter.

**Does it work offline?**
The included piano and built-in synths work offline. The app attempts to load an
external drum sample list during initialization; first-use drum and custom sample
downloads need internet. Do not rely on browser/sample caches as an offline pack.

**Where is my work saved?**
Projects, drafts, settings and personal snippets are stored in the local app
profile. Export project/library JSON for backups or sharing. An audio recording
is not an editable project. Export a recording before closing; unsaved recordings
are not a permanent audio-file library. Desktop Cloud profiles, save files and conflict review are implemented. Actual
Steam syncing depends on configuration and has not completed acceptance testing.

**What does preview do?**
Preview plays the selected snippet on the same Strudel engine without changing
editor code. It replaces existing playback. STOP silences it; RUN plays your
editor again. It is not another simultaneous player.

**Can I share code or add new sounds?**
Yes: use COPY CODE, project export or library export. Additional sounds can use
sample-source loaders shared with the song. Recipients need source access and
the relevant permissions. A library file does not install an engine adapter.

**Can I use recordings in videos or commercial projects?**
The software license does not automatically apply to every recording. Your
rights depend on compositions, code and samples used. Check third-party terms
and attribution, including the bundled Salamander piano's CC BY 3.0 license.
No blanket commercial-use or copyright clearance is promised.

**Why are some drum banks missing?**
Only loaded sound sources are available. RolandTR808 is not bundled because
redistribution permission has not been established. Add only sources you have
permission to use. A public URL is not a license.

**What do WAV and FLAC export?**
Both export the same stereo PCM16 recording at the current AudioContext sample
rate. FLAC compresses it losslessly; file-size savings vary. This is not MP3,
stems, multitrack export or a fixed 24-bit/192 kHz guarantee.

**Why does Sonic Pi ask for consent?**
It executes native Ruby with access to files/programs. Only run trusted code.
The experimental Windows bridge requires a separate Sonic Pi 5.0.0 installation.
It is not needed for Strudel and is disabled on Linux/browser builds.

**What should I include in a bug report?**
App/build version, OS, selected engine, steps, a small pattern and non-sensitive
terminal error text. Remove private paths, tokens and personal project data.
Do not post passwords, Steam Guard codes or unlicensed song/sample files.

## Deutsch

**Ist das schon die Vollversion?**
Die Haupt-App soll während der Tests Coming Soon bleiben. Beta-Anfragen erscheinen
bei aktivierter Anmeldung im Playtest-Bereich. Prüfe die aktuelle Seite; ein
Entwickler-Upload allein öffnet noch keine Anmeldung.

**Muss ich programmieren können?**
Du kannst mit Beispielen, Snippet-Vorschau und Piano Roll beginnen. Beim Ändern
deiner Musik lernst du kleine Teile von Strudel kennen. Die Hilfe erklärt Noten,
Akkorde und Tonleitern. Eine automatische Song-zu-Code-Umwandlung gibt es nicht.

**Funktioniert es offline?**
Das enthaltene Klavier und die eingebauten Synths funktionieren offline. Beim
Start versucht die App, eine externe Drum-Sample-Liste zu laden. Drum-Samples
und eigene Quellen benötigen beim ersten Download Internet. Der Cache ist kein
garantiertes Offline-Sample-Paket.

**Wie sichere und teile ich meine Musik?**
Projekte, Entwürfe, Einstellungen und Snippets liegen im lokalen App-Profil.
Exportiere Projekt-/Bibliotheks-JSON für Backups oder teile den Code. WAV/FLAC
enthält Audio, kein bearbeitbares Projekt. Exportiere Aufnahmen vor dem Schließen.
Desktop-Cloud-Profile, Speicherdateien und Konfliktprüfung sind eingebaut.
Die tatsächliche Steam-Synchronisierung hängt von der Konfiguration ab und
ist noch nicht vollständig abgenommen.

**Was macht die Vorschau?**
Sie spielt das gewählte Snippet über dieselbe Strudel-Engine und ersetzt laufende
Musik, ohne den Editor zu ändern. STOP beendet die Vorschau; RUN spielt wieder
deinen Editorcode. Es startet kein zweiter Player.

**Darf ich Aufnahmen veröffentlichen oder kommerziell nutzen?**
Die Softwarelizenz gilt nicht automatisch für jede Aufnahme. Es kommt auf die
Rechte an Komposition, Code und Samples an. Beachte erforderliche Credits und
Lizenzen, auch CC BY 3.0 beim enthaltenen Salamander-Klavier. Eine pauschale
Rechtefreigabe wird nicht versprochen.

**Kann ich neue Sounds oder Engines ergänzen?**
Sample-Loader und Quellen lassen sich mit dem Code teilen. Du brauchst Zugriff
und die nötigen Rechte an den Samples. Neue Engine-Adapter werden aus dem
Quellcode eingebaut; ein Bibliotheksimport installiert keine Engine.

**Welche Qualität hat der Export?**
WAV und FLAC enthalten dieselbe Stereo-PCM16-Aufnahme mit der aktuellen
AudioContext-Samplerate. FLAC ist verlustfrei komprimiert; die Ersparnis hängt
vom Song ab. Mehrspur-/Stem-Export und MP3 sind nicht implementiert.

**Wie melde ich einen Fehler?**
Schicke Version, Betriebssystem, Engine, Schritte und ein kurzes Codebeispiel
mit unkritischem Fehlertext an [[REPLACE]]. Entferne private Pfade, Tokens und
persönliche Daten. Keine Passwörter, Steam-Guard-Codes oder fremden Songdateien
öffentlich posten.
