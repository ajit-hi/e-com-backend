create table order_products(
    order_id int not null references orders(id),
    product_id int not null references products(id),
    quantity int not null,
    primary key (order_id, product_id)
)