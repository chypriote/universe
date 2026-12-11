# Loupe

A local app that helps the Owner sort and rate the photos of one folder, for the Owner alone.

## Language

### Photos

**Batch**:
One folder the Owner opens in Loupe, up to about 150 files. Loupe works on one Batch at a time.
_Avoid_: Album, set, import

**Photo**:
One shot in a Batch. A RAW + JPEG pair of the same shot is one Photo with two files. A phone photo is the same kind of Photo. A Photo has one Decision and at most one Critique.
_Avoid_: Picture, image, file

**Original**:
A file of a Photo in the Batch folder. Loupe never moves, edits or deletes it.

### Sorting

**Decision**:
The state of a Photo: Undecided, Kept or Rejected. Every Photo starts Undecided and may end the Batch Undecided. Only Kept Photos go to the selection folder.

**Keep**:
Set a Photo to Kept.

**Reject**:
Set a Photo to Rejected. A Rejected Photo stays in the Batch and can still have a Critique.

**Group**:
Similar shots of one Batch, shown side by side for comparison. A Photo is in at most one Group.

**Pick**:
The one Photo the Owner chooses in a Group. Picking it sets it to Kept and sets the other Photos of the Group to Rejected.

**Selection folder**:
The folder that receives a copy of every Kept Photo. The Originals stay where they are.

### Rating

**Critique**:
The AI's opinion of one Photo: a Score and a short text on overall impact, composition and originality. It does not depend on the Decision. For a Group, the AI also suggests a Pick; the Owner decides.

**Score**:
The number from 1 to 10 in a Critique.

## Relationships

- A Batch has many Photos; a Photo has one or two Originals.
- A Photo has one Decision and at most one Critique.
- A Group has two or more Photos and at most one Pick.

## Flagged ambiguities

- Zhongguo also has "Photo": an uploaded picture shown on the site. It is a different thing from a Loupe Photo. Loupe has no link to Zhongguo.
- "Owner" means Nico, as in the other apps.
