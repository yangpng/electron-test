import Dexie from 'dexie';

// 创建名为 MyDatabase 的数据库
export const db = new Dexie('MyDatabase');

// 定义版本和表结构
db.version(1).stores({
  providers: '++id, name'  // ++id 自增主键，name 和 age 建索引
});
