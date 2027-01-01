; Starts MS-DOS 2.0 and then COMMAND.COM.
; It runs once, right after MSDOS.SYS is in memory, at 0070:00C0. The device
; drivers are in the same segment, starting at offset 0.

        cpu     8086
        org     0C0h

DOS_SEGMENT     equ     0100h
MEMORY_TOP      equ     0A000h          ; 640 KB in paragraphs
ROM_SEGMENT     equ     0F000h
ROM_NOBODY      equ     0E118h          ; as in emulator/bios.blood

; Fields of the DOS variables that the kernel returns in ES:DI.
VARS_FILES      equ     4
VARS_BUFFERS    equ     19

EXTRA_FILES     equ     8
FILE_SIZE       equ     40
BUFFER_SIZE     equ     16 + 512

start:
        cli
        mov     ax, cs
        mov     ds, ax
        mov     ss, ax
        mov     sp, stack_top
        cld
        xor     si, si                  ; DS:SI = first device driver
        mov     dx, MEMORY_TOP
        call    DOS_SEGMENT:0           ; returns DS = first program segment
        sti
        mov     [cs:first_program], ds

        ; One more disk buffer and more file handles, the job of CONFIG.SYS.
        lds     si, [es:di + VARS_FILES]
        mov     word [si], files
        mov     [si + 2], cs
        push    cs
        pop     ds
        mov     ax, [es:di + VARS_BUFFERS]
        mov     [buffer], ax
        mov     ax, [es:di + VARS_BUFFERS + 2]
        mov     [buffer + 2], ax
        mov     word [buffer + 4], 00FFh        ; free, no drive
        mov     word [es:di + VARS_BUFFERS], buffer
        mov     [es:di + VARS_BUFFERS + 2], cs

        ; DOS 2 clears INT 2Fh, and programs made for DOS 3 call it without
        ; looking. Point it at the IRET that the ROM keeps for that.
        push    ds
        mov     dx, ROM_SEGMENT
        mov     ds, dx
        mov     dx, ROM_NOBODY
        mov     ax, 252Fh
        int     21h
        pop     ds

        mov     bx, [first_program]
        mov     ah, 50h                 ; current program = first program
        int     21h

        ; Keep the first program segment out of the free memory.
        mov     bx, 10h
        mov     ah, 48h
        int     21h
        dec     ax
        mov     es, ax
        mov     word [es:1], 8          ; owner: the system

        ; Without these closes DOS uses its temporary entries, and every
        ; write to the screen becomes 128 times too long.
        xor     bx, bx
.close:
        mov     ah, 3Eh
        int     21h
        inc     bx
        cmp     bx, 5
        jb      .close

        mov     dx, con_name
        mov     ax, 3D02h
        int     21h
        mov     bx, ax
        mov     ah, 45h                 ; standard output
        int     21h
        mov     ah, 45h                 ; standard error
        int     21h
        mov     dx, aux_name
        mov     ax, 3D02h
        int     21h
        mov     dx, prn_name
        mov     ax, 3D01h
        int     21h

        push    cs
        pop     es
        mov     [exec_block + 4], cs
        mov     [exec_block + 8], cs
        mov     [exec_block + 12], cs
        mov     bx, exec_block
        mov     dx, command_name
        mov     ax, 4B00h
        int     21h

        push    cs
        pop     ds
        mov     dx, no_command
        mov     ah, 9
        int     21h
.stop:
        hlt
        jmp     .stop

con_name        db      "CON", 0
aux_name        db      "AUX", 0
prn_name        db      "PRN", 0
command_name    db      "A:\COMMAND.COM", 0
command_line    db      2, "/P", 13
no_command      db      "Bad or missing Command Interpreter", 13, 10, "$"

        align   2
exec_block      dw      0
                dw      command_line, 0
                dw      empty_fcb, 0
                dw      empty_fcb, 0
empty_fcb       times 16 db 0
first_program   dw      0

files           dd      -1
                dw      EXTRA_FILES

        ; Only the space from here on; the memory is already zero.
        absolute $
                resb    EXTRA_FILES * FILE_SIZE
buffer          resb    BUFFER_SIZE
stack           resb    256
stack_top:
end_of_io:
