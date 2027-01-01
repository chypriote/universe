# 3. The AI runs in Loupe, on small copies in their own folder

Date: 2027-01-01. Decided by the Owner (issues #796 and #799).

Porter has no AI. It sends Small copies to Loupe, from anywhere the phone can reach the PC (Loupe ADR 0003), and asks for the results when it is open. Loupe forms the Similar sets and makes Suggestions, the Short list and Folder guesses, through Claude Code (Loupe ADR 0001). If the PC cannot be reached, the Owner sorts by hand.

Small copies go to a folder apart from Loupe's Day folders, because those hold full files that are never changed and that Copy keepers copies to the Selection folder.

## Considered options

- **AI on the phone**: no wait and no PC, but not tested. A later test.
- **Send the full files**: slow on a mobile network, and the NAS gets the full files from the phone anyway.
