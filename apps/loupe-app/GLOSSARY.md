# Loupe app

An Android app that helps the Owner sort the photos on the phone and move them to the NAS, for the Owner alone. The AI part runs in Loupe web (`apps/loupe-web`). "Loupe" below means Loupe web.

## Language

### Photos

**Day**:
All photos on the phone with the same capture date (the date of the file when there is none). The Owner sorts and moves one Day at a time.
_Avoid_: Batch (Loupe's word for the folder it opens), album

**Photo**:
One picture file on the phone. Videos are not Photos. An edited export is a Photo of its own.

**Edited**:
A Photo that a photo editor saved. The app proposes it for a Photo that Lightroom saved, and for a Photo in a folder named `AdobeLightroom`, with a name that starts with `_`, or listed in the settings; the Owner can correct it. The app cannot know that a Photo was posted.

**Sorted photo**:
A Photo outside the camera folder (`DCIM/Camera`), or one that looks Edited. It is already sorted: it is not sent to Loupe, and a Delete leaves it on the phone.

### Sorting

**Small copy**:
A reduced copy of a Photo that the app sends to Loupe for sorting. It is never stored as the Photo and never goes to the Selection folder.
_Avoid_: Preview, thumbnail

**Similar set**:
Similar shots of one Day that the Owner compares. A Loupe Group. A set of food or drinks is not shown.

**Suggestion**:
A Photo that the AI marks as a likely choice in a Similar set, with a one-line reason.

**Short list**:
The 8 to 15 Photos of a Day (more if many are good) that the AI proposes as worth a post, each with a one-line reason and no score. A Photo of food or drinks is never on it.
_Avoid_: Top picks, ranking

**Keep**:
The Owner's choice for a Photo, in a Similar set or on the Short list. A Kept Photo stays on the phone after the move.

**Reject**:
The Owner's choice against a Photo. A Rejected Photo is not deleted; it moves to the NAS with the others.

### Moving

**Folder rule**:
The Owner's private rule that says which NAS folder a kind of Photo goes to. Edited Photos have folders apart from the others. The rules are never in the repo.

**Folder guess**:
The folder the AI proposes for a Photo from the Folder rules. The Owner confirms or changes it.

**Move**:
Copy a Photo to its NAS folder and check the copy. The Photo stays on the phone until a Delete.

**Delete**:
The Owner's action that removes from the phone the moved Photos of a Day that are not Kept and not Sorted photos.

## Relationships

- A Day has many Photos; it has zero or more Similar sets and at most one Short list.
- A Suggestion, a Short list and a Folder guess are never the Owner's choice.
- A Photo leaves the phone only by a Delete, and only after its copy on the NAS is checked.
