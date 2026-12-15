create table user_profiles (
    user_id int primary key,
    constraint users_foreign_key foreign key (user_id) references users(id),
    profile_pic text
);