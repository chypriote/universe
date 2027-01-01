# 2. The app copies photos to the NAS itself, over SMB

Date: 2027-01-01. Decided with the Owner (issues #793 and #795).

The app copies the full original files to the NAS over SMB, on home Wi-Fi only. No server part is necessary, and the PC can be off. The app never overwrites a file on the NAS. It copies, reads the copy back and compares size and hash. Only a checked copy can be deleted from the phone, and the Owner decides when.

## Considered options

- **Through Loupe on the PC**: the full files would cross the network twice and the move would need the PC.
- **Away from home too**: it needs the NAS reachable from outside. Not in v1.
