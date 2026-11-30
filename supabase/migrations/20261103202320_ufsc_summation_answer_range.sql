alter table public.physics_questions
  drop constraint physics_questions_correct_option_check;

alter table public.physics_questions
  add constraint physics_questions_correct_option_check
  check (
    correct_option is null
    or correct_option in ('A', 'B', 'C', 'D', 'E')
    or correct_option ~ '^(0[0-9]|[1-9][0-9]|1[01][0-9]|12[0-7])$'
  );
