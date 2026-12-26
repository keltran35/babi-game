import { levelById } from '../../src/content/levels';
import { orderId } from '../../src/content/levels/orders';
import { checkRooms } from './rooms';

checkRooms(Array.from({ length: 40 }, (_, i) => levelById(orderId(i + 1))!));
