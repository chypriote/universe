# Loupe

A local app that helps the Owner sort and rate the photos of one folder, for the Owner alone.

## Language

### Photos

**Batch**:
One folder the Owner opens in Loupe, up to about 150 files. Loupe works on one Batch at a time. A Batch can hold camera and phone Photos together. A Send can add Photos to a Batch that is open.
_Avoid_: Album, set, import

**Photo**:
One shot in a Batch. A RAW + JPEG pair of the same shot (NEF or DNG) is one Photo with two files. A phone photo is the same kind of Photo, in any format the phone saves (JPEG, HEIC, DNG). Videos and Live Photo clips are not Photos. A Photo has one Decision and at most one Critique.
_Avoid_: Picture, image, file

**Original**:
A file of a Photo in the Batch folder. Loupe never moves, edits or deletes it.

### Phone

**Send**:
The Owner sends photos from the phone gallery to Loupe, from anywhere the phone can reach the PC. The files arrive unchanged in the Day folder of their capture date. The Owner can set another date for a Send. A file already there with the same name and size is skipped.
_Avoid_: Upload, import, sync

**Day folder**:
A folder named by a capture date (for example `2026-12-11`), in the root folder the Owner sets once. All sent photos taken on that date go into it, so it is one Batch. A photo with no capture date goes by the date of its file on the phone.

**Paired phone**:
The phone that holds Loupe's secret token. The Owner pairs it once; every Send uses the token. A new token unpairs the old phone.

### Sorting

**Decision**:
The state of a Photo: Undecided, Kept or Rejected. Every Photo starts Undecided and may end the Batch Undecided. Only Kept Photos go to the selection folder.

**Keep**:
Set a Photo to Kept.

**Reject**:
Set a Photo to Rejected. A Rejected Photo stays in the Batch and can still have a Critique.

**Group**:
Similar shots of one Batch, compared one after the other. Loupe forms Groups from a perceptual hash (pHash): a Photo joins the Group of the shot before it (in capture time order) when their pHashes are close. The Owner can join a Photo to the next one or take it out of its Group by hand. A Photo is in at most one Group.

**Pick**:
A Photo the Owner chooses in a Group. The Owner can Pick one or more Photos. When the Owner finishes the Group, the Picks become Kept and the other Photos of the Group become Rejected.
_Avoid_: Select, winner

**Selection folder**:
The one folder, set once by the Owner, that receives a copy of every Kept Photo of every Batch, with no subfolders. The copies are not Originals: Loupe writes into them and deletes them. When a file of the same name from another Photo is already there, Loupe adds the capture date (`-MMDD`) to the names of all files of the new Photo.

**Copy keepers**:
The Owner's action that makes the Selection folder match the Kept Photos of one Batch: it copies the new ones, updates the Stars and title of the copies, and deletes the copies of this Batch whose Photo is no longer Kept. The Owner can run it again at any time. Loupe copies nothing before it.
_Avoid_: Export, sync

### Rating

**Sorter**:
The quick AI step the Owner starts for a Batch. It looks at each Group and makes up to two Suggestions in it. A Photo in no Group gets no Suggestion. The Sorter gives no Score.

**Suggestion**:
A Photo the Sorter marks as a likely Pick in its Group, with a one-line reason. A Suggestion is never a Decision: the Owner Picks or Keeps.
_Avoid_: AI pick, recommendation

**Critique**:
The AI's opinion of one Photo the Owner chooses: a title, a global Score, a Score for each criterion (overall impact, composition, originality) and two or three sentences on each criterion. It runs only when the Owner asks for it, on any Photo, whatever its Decision. A new Critique of the same Photo replaces the old one.

**Score**:
A number from 1 to 10 in a Critique. The global Score is the AI's overall view of the Photo, not the average of the criterion Scores. The Owner cannot change a Score and gives no rating of their own: their opinion is the Decision.

**Stars**:
The 1 to 5 rating Loupe gives a Photo for the Owner's photo editor: the global Score divided by 2, rounded up. Only a Photo with a Critique has Stars. A Rejected Photo has a reject mark in place of Stars.
_Avoid_: Rating

## Relationships

- A Batch has many Photos; a Photo has one or two Originals.
- A Photo has one Decision and at most one Critique.
- A Group has two or more Photos, up to two Suggestions and, once finished, one or more Picks.
- A Send adds Photos to one or more Day folders; Photos it adds start Undecided.
- A Kept Photo has at most one copy in the Selection folder, made by Copy keepers.

## Flagged ambiguities

- Zhongguo also has "Photo": an uploaded picture shown on the site. It is a different thing from a Loupe Photo. Loupe has no link to Zhongguo.
- "Owner" means Nico, as in the other apps.
- Photos can also reach a folder by the phone's sync app or a cable copy. That is not a Send: Loupe only sees the folder.
