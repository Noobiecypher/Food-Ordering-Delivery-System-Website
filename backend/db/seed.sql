create database if not exists DBMS_Project;
use DBMS_Project;

create table if not exists Restaurant (
Restaurant_ID int primary key auto_increment,
Restaurant_Name varchar(255) not null,
Restaurant_Address text not null
);

create table if not exists Customer (
Customer_ID int primary key auto_increment,
Customer_Name varchar(255) not null,
Customer_Phone_Number varchar(15) unique not null,
Customer_Address text not null,
constraint chk_customer_phone check (Customer_Phone_Number not like '%[A-Z]%')
);

create table if not exists Delivery_Person (
DP_ID int primary key auto_increment,
DP_Name varchar(255) not null,
DP_Phone_Number varchar(15) unique not null,
constraint chk_dp_phone check (DP_Phone_Number not like '%[A-Z]%')
);

create table if not exists Food_Item (
Item_ID int primary key auto_increment,
Item_Name varchar(255) not null,
Price decimal(10,2) not null,
Restaurant_ID int not null,
constraint chk_item_price check (Price > 0),
constraint fk_item_restaurant foreign key (Restaurant_ID)
references Restaurant(Restaurant_ID)
on delete cascade
on update cascade
);

create table if not exists Orders (
Order_ID int primary key auto_increment,
Order_Date timestamp default current_timestamp not null,
Total_Amount decimal(10,2) not null,
Customer_ID int not null,
Restaurant_ID int not null,
DP_ID int null,
constraint chk_total_amount check (Total_Amount >= 0),
constraint fk_order_customer foreign key (Customer_ID)
references Customer(Customer_ID)
on delete restrict
on update cascade,
constraint fk_order_restaurant foreign key (Restaurant_ID)
references Restaurant(Restaurant_ID)
on delete restrict
on update cascade,
constraint fk_order_delivery foreign key (DP_ID)
references Delivery_Person(DP_ID)
on delete set null
on update cascade
);

create table if not exists Order_Detail (
Order_ID int not null,
Item_ID int not null,
Quantity int not null,
primary key (Order_ID, Item_ID),
constraint chk_quantity check (Quantity > 0),
constraint fk_detail_order foreign key (Order_ID)
references Orders(Order_ID)
on delete cascade
on update cascade,
constraint fk_detail_item foreign key (Item_ID)
references Food_Item(Item_ID)
on delete cascade
on update cascade
);

insert ignore into Restaurant (Restaurant_ID, Restaurant_Name, Restaurant_Address) values
(101,'Yummpys','In front of Mess 1'),
(102,'Hotspot','On Sangam Marg'),
(103,'Whichplease','In front of Mess 2'),
(104,'Tea Time','CP');

insert ignore into Food_Item (Item_ID, Item_Name, Price, Restaurant_ID) values
(501,'Rice Bowl',9.99,101),
(502,'Fries',12.50,101),
(503,'Fried Maggie',14.00,102),
(504,'Kulcha',16.50,102),
(505,'3 Layer Tandoori Paneer Sandwich',18.00,103),
(506,'DMM',12.00,103),
(507,'Tea',3.50,104),
(508,'Cold Coffee',8.99,104);

insert ignore into Customer (Customer_ID, Customer_Name, Customer_Phone_Number, Customer_Address) values
(201,'Kimtani','5551234567','456 Elm St, Apt 4B'),
(202,'Sarayu','5552345678','789 Maple Dr, House 12'),
(203,'Aryan','5553456789','101 Birch Way, Unit 202'),
(204,'Divvij','5554567890','222 Walnut St, East Wing');

insert ignore into Delivery_Person (DP_ID, DP_Name, DP_Phone_Number) values
(301,'Akshat','5559876543'),
(302,'Mirinda','5558765432'),
(303,'Anish','5557654321');

insert ignore into Orders (Order_ID, Order_Date, Total_Amount, Customer_ID, Restaurant_ID, DP_ID) values
(9001,'2023-10-27 12:00:00',22.49,201,101,301),
(9002,'2023-10-27 13:30:00',30.00,202,103,302),
(9003,'2023-10-27 18:45:00',33.00,203,102,303),
(9004,'2023-10-27 19:00:00',15.99,204,104,null);

insert ignore into Order_Detail (Order_ID, Item_ID, Quantity) values
(9001,501,1),
(9001,502,1),
(9002,505,1),
(9002,506,1),
(9003,504,2),
(9004,507,2),
(9004,508,1);

alter table Restaurant auto_increment = 200;
alter table Food_Item auto_increment = 600;
alter table Customer auto_increment = 300;
alter table Delivery_Person auto_increment = 400;
alter table Orders auto_increment = 10000;