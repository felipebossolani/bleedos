; CARD.COM: shows CARD.TXT letter by letter, with a soft tick for each one.
; Any key shows the rest at once. The text is only ever text: bytes below 32
; are never printed, except the end of a line.

        cpu     8086
        org     100h

COUNTS_PER_LETTER equ   33000           ; about 28 ms of the timer
LINE_PAUSE      equ     6               ; letters
MARGIN          equ     2
TEXT_SIZE       equ     2048
END_OF_FILE     equ     1Ah

start:
        cld
        mov     dx, file_name
        mov     ax, 3D00h
        int     21h
        jc      missing
        mov     bx, ax
        mov     dx, text
        mov     cx, TEXT_SIZE
        mov     ah, 3Fh
        int     21h
        jc      missing
        mov     si, text
        mov     di, text
        add     di, ax                  ; DI = end of the text
        mov     ah, 3Eh
        int     21h

        mov     ax, 3                   ; clear the screen
        int     10h
        mov     dx, 0100h + MARGIN
        call    move_cursor

next:
        cmp     si, di
        jae     done
        lodsb
        cmp     al, END_OF_FILE
        je      done
        cmp     al, 10
        je      new_line
        cmp     al, 32
        jb      next
        mov     ah, 0Eh
        mov     bx, 7
        int     10h
        cmp     al, 32
        je      .quiet
        call    tick
.quiet:
        mov     cx, 1
        call    pause
        jmp     next

new_line:
        call    next_row
        mov     cx, LINE_PAUSE
        call    pause
        jmp     next

done:                                   ; COMMAND.COM starts a new line itself
        mov     ax, 4C00h
        int     21h

missing:
        mov     dx, no_file
        mov     ah, 9
        int     21h
        mov     ax, 4C01h
        int     21h

; Goes to the left margin of the next row, scrolling with DOS when needed.
next_row:
        mov     dx, line_end
        mov     ah, 9
        int     21h
        mov     ah, 3
        xor     bh, bh
        int     10h
        mov     dl, MARGIN
move_cursor:
        mov     ah, 2
        xor     bh, bh
        int     10h
        ret

; One short push of the speaker, without the timer tone.
tick:
        in      al, 61h
        and     al, 0FCh
        mov     ah, al
        or      al, 2
        out     61h, al
        mov     cx, 60
.hold:
        loop    .hold
        mov     al, ah
        out     61h, al
        ret

; Waits CX letters, measured with the timer so Turbo does not matter.
pause:
        cmp     byte [hurry], 0
        jne     .out
        mov     ah, 1
        int     16h
        jz      .letter
        xor     ah, ah
        int     16h
        mov     byte [hurry], 1
.out:
        ret
.letter:
        call    read_timer
        mov     bp, ax
.wait:
        call    read_timer
        mov     dx, bp
        sub     dx, ax                  ; the timer counts down
        cmp     dx, COUNTS_PER_LETTER
        jb      .wait
        loop    .letter
        ret

read_timer:
        xor     al, al
        out     43h, al
        in      al, 40h
        mov     ah, al
        in      al, 40h
        xchg    al, ah
        ret

file_name       db      "CARD.TXT", 0
no_file         db      "CARD.TXT not found", 13, 10, "$"
line_end        db      13, 10, "$"
hurry           db      0

        section .bss
text            resb    TEXT_SIZE
