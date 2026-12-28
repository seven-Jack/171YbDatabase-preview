set positional-arguments

default:
    @just --list

# Validate the workspace and capture evidence from the running preview.
verify *args:
    @./scripts/verify-preview.sh "$@"
